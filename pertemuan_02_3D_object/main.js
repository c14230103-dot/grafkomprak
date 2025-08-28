    function main() {
        /** @type {HTMLCanvasElement} */
        var CANVAS = document.getElementById("mycanvas");
        CANVAS.width = Math.min(window.innerWidth * 0.8, 800);
        CANVAS.height = Math.min(window.innerHeight * 0.7, 600);

        /*===================== GET WEBGL CONTEXT ===================== */
        /** @type {WebGLRenderingContext} */
        var GL;
        try {
            GL = CANVAS.getContext("webgl", { antialias: true });
        } catch (e) {
            alert("WebGL context cannot be initialized");
            return false;
        }

        /*========================= SHADERS ========================= */
        var shader_vertex_source = `
            attribute vec3 position;
            uniform mat4 Pmatrix;
            uniform mat4 Vmatrix;
            uniform mat4 Mmatrix;
            attribute vec3 color;
            varying vec3 vColor;

            void main(void) {
                gl_Position = Pmatrix * Vmatrix * Mmatrix * vec4(position, 1.);
                vColor = color;
            }`;

        var shader_fragment_source = `
            precision mediump float;
            varying vec3 vColor;

            void main(void) {
                gl_FragColor = vec4(vColor, 1.);
            }`;

        var compile_shader = function (source, type, typeString) {
            var shader = GL.createShader(type);
            GL.shaderSource(shader, source);
            GL.compileShader(shader);
            if (!GL.getShaderParameter(shader, GL.COMPILE_STATUS)) {
                alert("ERROR IN " + typeString + " SHADER: " + GL.getShaderInfoLog(shader));
                return false;
            }
            return shader;
        };
        var shader_vertex = compile_shader(shader_vertex_source, GL.VERTEX_SHADER, "VERTEX");
        var shader_fragment = compile_shader(shader_fragment_source, GL.FRAGMENT_SHADER, "FRAGMENT");

        var SHADER_PROGRAM = GL.createProgram();
        GL.attachShader(SHADER_PROGRAM, shader_vertex);
        GL.attachShader(SHADER_PROGRAM, shader_fragment);
        GL.linkProgram(SHADER_PROGRAM);

        // Get attribute and uniform locations
        var _position = GL.getAttribLocation(SHADER_PROGRAM, "position");
        GL.enableVertexAttribArray(_position);

        var _color = GL.getAttribLocation(SHADER_PROGRAM, "color");
        GL.enableVertexAttribArray(_color);

        var _Pmatrix = GL.getUniformLocation(SHADER_PROGRAM, "Pmatrix");
        var _Vmatrix = GL.getUniformLocation(SHADER_PROGRAM, "Vmatrix");
        var _Mmatrix = GL.getUniformLocation(SHADER_PROGRAM, "Mmatrix");

        GL.useProgram(SHADER_PROGRAM);

        /*======================== THE CUBE ======================== */
        // Define cube vertices with positions and colors
        var cube_vertex = [
            -1, -1, -1, 0, 0, 0,  // 0
             1, -1, -1, 1, 0, 0,  // 1
             1,  1, -1, 1, 1, 0,  // 2
            -1,  1, -1, 0, 1, 0,  // 3
            -1, -1,  1, 0, 0, 1,  // 4
             1, -1,  1, 1, 0, 1,  // 5
             1,  1,  1, 1, 1, 1,  // 6
            -1,  1,  1, 0, 1, 1   // 7
        ];

        var CUBE_VERTEX = GL.createBuffer();
        GL.bindBuffer(GL.ARRAY_BUFFER, CUBE_VERTEX);
        GL.bufferData(GL.ARRAY_BUFFER, new Float32Array(cube_vertex), GL.STATIC_DRAW);

        // Define cube faces (indices)
        var cube_faces = [
            0, 1, 2, 0, 2, 3,     // Front face
            4, 5, 6, 4, 6, 7,     // Back face
            0, 3, 7, 0, 4, 7,     // Left face
            1, 2, 6, 1, 5, 6,     // Right face
            2, 3, 6, 3, 7, 6,     // Top face
            0, 1, 5, 0, 4, 5      // Bottom face
        ];

        var CUBE_FACES = GL.createBuffer();
        GL.bindBuffer(GL.ELEMENT_ARRAY_BUFFER, CUBE_FACES);
        GL.bufferData(GL.ELEMENT_ARRAY_BUFFER, new Uint16Array(cube_faces), GL.STATIC_DRAW);

        /*====================== MATRIX SETUP ====================== */
        // Set up projection matrix using LIBS
        var aspect = CANVAS.width / CANVAS.height;
        var PROJMATRIX = LIBS.get_projection(40, aspect, 0.1, 100.0);
        
        // View matrix (camera position)
        var VIEWMATRIX = LIBS.get_I4();
        LIBS.translateZ(VIEWMATRIX, -5); // Move camera back
        
        // Model matrix (cube transformation)
        var MOVEMATRIX = LIBS.get_I4();

        /*===================== INTERACTION SETUP ====================== */
        // Mouse control variables
        var THETA = 0, PHI = 0;
        var drag = false;
        var x_prev, y_prev;
        var dX = 0, dY = 0;
        var FRICTION = 0.05;
        
        // Zoom variable
        var ZOOM = 1;
        var ZOOM_SPEED = 0.1;
        
        // Color change variable
        var colorChange = false;
        var colorChangeTime = 0;

        // Mouse event handlers
        var mouseDown = function (e) {
            drag = true;
            x_prev = e.pageX;
            y_prev = e.pageY;
            e.preventDefault();
            return false;
        };

        var mouseUp = function (e) {
            drag = false;
            
            // Change color on click
            colorChange = true;
            colorChangeTime = Date.now();
        };

        var mouseMove = function (e) {
            if (!drag) return false;
            dX = (e.pageX - x_prev) * 2 * Math.PI / CANVAS.width;
            dY = (e.pageY - y_prev) * 2 * Math.PI / CANVAS.height;
            THETA += dX;
            PHI += dY;
            x_prev = e.pageX;
            y_prev = e.pageY;
            e.preventDefault();
        };

        // Mouse wheel for zoom
        var mouseWheel = function (e) {
            e.preventDefault();
            var delta = Math.max(-1, Math.min(1, (e.wheelDelta || -e.detail)));
            ZOOM += delta * ZOOM_SPEED;
            ZOOM = Math.max(0.1, Math.min(5, ZOOM)); // Limit zoom range
        };

        // Keyboard controls
        var SPEED = 0.05;
        var keyDown = function (e) {
            switch(e.key.toLowerCase()) {
                case 'w':
                    dY -= SPEED;
                    break;
                case 'a':
                    dX -= SPEED;
                    break;
                case 's':
                    dY += SPEED;
                    break;
                case 'd':
                    dX += SPEED;
                    break;
                case 'q':
                    ZOOM += ZOOM_SPEED;
                    ZOOM = Math.min(5, ZOOM);
                    break;
                case 'e':
                    ZOOM -= ZOOM_SPEED;
                    ZOOM = Math.max(0.1, ZOOM);
                    break;
            }
        };

        // Register event listeners
        CANVAS.addEventListener("mousedown", mouseDown, false);
        CANVAS.addEventListener("mouseup", mouseUp, false);
        CANVAS.addEventListener("mouseout", mouseUp, false);
        CANVAS.addEventListener("mousemove", mouseMove, false);
        CANVAS.addEventListener("wheel", mouseWheel, false);
        CANVAS.addEventListener("DOMMouseScroll", mouseWheel, false); // Firefox
        window.addEventListener("keydown", keyDown, false);

        /*========================= DRAWING ========================= */
        GL.enable(GL.DEPTH_TEST);
        GL.depthFunc(GL.LEQUAL);
        GL.clearColor(0.0, 0.0, 0.0, 1.0);
        GL.clearDepth(1.0);

        var time_prev = 0;
        var animate = function (time) {
            GL.viewport(0, 0, CANVAS.width, CANVAS.height);
            GL.clear(GL.COLOR_BUFFER_BIT | GL.DEPTH_BUFFER_BIT);

            var dt = time - time_prev;
            time_prev = time;

            // Apply friction if not dragging
            if (!drag) {
                dX *= (1 - FRICTION);
                dY *= (1 - FRICTION);
                THETA += dX;
                PHI += dY;
            }

            // Update model matrix with rotation
            LIBS.set_I4(MOVEMATRIX);
            LIBS.rotateY(MOVEMATRIX, THETA);
            LIBS.rotateX(MOVEMATRIX, PHI);

            // Update view matrix with zoom
            LIBS.set_I4(VIEWMATRIX);
            LIBS.translateZ(VIEWMATRIX, -5 * ZOOM);

            // Apply color change effect if needed
            if (colorChange) {
                var elapsed = Date.now() - colorChangeTime;
                if (elapsed < 500) { // 0.5 seconds effect
                    var intensity = 0.5 + 0.5 * Math.sin(elapsed / 500 * Math.PI * 2);
                    GL.clearColor(intensity * 0.2, intensity * 0.1, intensity * 0.3, 1.0);
                } else {
                    colorChange = false;
                    GL.clearColor(0.0, 0.0, 0.0, 1.0);
                }
            }

            // Send matrices to shader
            GL.uniformMatrix4fv(_Pmatrix, false, PROJMATRIX);
            GL.uniformMatrix4fv(_Vmatrix, false, VIEWMATRIX);
            GL.uniformMatrix4fv(_Mmatrix, false, MOVEMATRIX);

            // Draw the cube
            GL.bindBuffer(GL.ARRAY_BUFFER, CUBE_VERTEX);
            GL.vertexAttribPointer(_position, 3, GL.FLOAT, false, 4 * (3 + 3), 0);
            GL.vertexAttribPointer(_color, 3, GL.FLOAT, false, 4 * (3 + 3), 4 * 3);
            GL.bindBuffer(GL.ELEMENT_ARRAY_BUFFER, CUBE_FACES);
            GL.drawElements(GL.TRIANGLES, cube_faces.length, GL.UNSIGNED_SHORT, 0);
            
            GL.flush();
            requestAnimationFrame(animate);
        };
        animate(0);
    }
    window.addEventListener('load', main);