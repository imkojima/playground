/**
 * Cyberpunk Particle Effect
 * 6,000 particles forming "test" text with interactive physics
 */

class CyberpunkParticleSystem {
    constructor() {
        this.PARTICLE_COUNT = 6000;
        this.mouse = { x: 0, y: 0, radius: 150 };
        this.time = 0;

        // Physics parameters
        this.physics = {
            attractionForce: 0.08,
            repulsionForce: 8000,
            repulsionRadius: 120,
            friction: 0.92,
            fluidWaveStrength: 0.5,
            fluidWaveSpeed: 0.002,
            returnSpeed: 0.05
        };

        this.init();
    }

    init() {
        // Setup Three.js scene
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.z = 400;

        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x0a0a0f, 1);

        document.getElementById('container').appendChild(this.renderer.domElement);

        // Generate text positions
        this.textPositions = this.generateTextPositions('test');

        // Create particles
        this.createParticles();

        // Add post-processing glow effect
        this.addGlowEffect();

        // Event listeners
        this.addEventListeners();

        // Start animation
        this.animate();
    }

    generateTextPositions(text) {
        const canvas = document.getElementById('textCanvas');
        const ctx = canvas.getContext('2d');

        // Set canvas size
        canvas.width = 800;
        canvas.height = 300;

        // Setup text style
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 180px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Draw text
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);

        // Get pixel data
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const positions = [];

        // Sample pixels to create positions
        const gap = 3; // Sampling density

        for (let y = 0; y < canvas.height; y += gap) {
            for (let x = 0; x < canvas.width; x += gap) {
                const index = (y * canvas.width + x) * 4;
                const alpha = imageData.data[index + 3];

                if (alpha > 128) {
                    positions.push({
                        x: x - canvas.width / 2,
                        y: -(y - canvas.height / 2)
                    });
                }
            }
        }

        return positions;
    }

    createParticles() {
        // Geometry for particles
        this.geometry = new THREE.BufferGeometry();

        // Arrays for particle data
        this.positions = new Float32Array(this.PARTICLE_COUNT * 3);
        this.velocities = new Float32Array(this.PARTICLE_COUNT * 3);
        this.targetPositions = new Float32Array(this.PARTICLE_COUNT * 3);
        this.colors = new Float32Array(this.PARTICLE_COUNT * 3);
        this.sizes = new Float32Array(this.PARTICLE_COUNT);
        this.originalColors = new Float32Array(this.PARTICLE_COUNT * 3);

        // Cyberpunk color palette
        const cyberpunkColors = [
            new THREE.Color(0x00ffff), // Cyan
            new THREE.Color(0xff00ff), // Magenta
            new THREE.Color(0xff0080), // Hot pink
            new THREE.Color(0x00ff80), // Neon green
            new THREE.Color(0x8000ff), // Purple
            new THREE.Color(0xffff00), // Yellow
        ];

        // Initialize particles
        for (let i = 0; i < this.PARTICLE_COUNT; i++) {
            const i3 = i * 3;

            // Assign target position from text or random
            let targetX, targetY, targetZ;

            if (i < this.textPositions.length) {
                const pos = this.textPositions[i % this.textPositions.length];
                targetX = pos.x + (Math.random() - 0.5) * 5;
                targetY = pos.y + (Math.random() - 0.5) * 5;
                targetZ = (Math.random() - 0.5) * 30;
            } else {
                // Extra particles scattered around
                const textPos = this.textPositions[Math.floor(Math.random() * this.textPositions.length)];
                targetX = textPos.x + (Math.random() - 0.5) * 50;
                targetY = textPos.y + (Math.random() - 0.5) * 50;
                targetZ = (Math.random() - 0.5) * 50;
            }

            this.targetPositions[i3] = targetX;
            this.targetPositions[i3 + 1] = targetY;
            this.targetPositions[i3 + 2] = targetZ;

            // Start positions (random explosion effect)
            this.positions[i3] = (Math.random() - 0.5) * 1000;
            this.positions[i3 + 1] = (Math.random() - 0.5) * 1000;
            this.positions[i3 + 2] = (Math.random() - 0.5) * 500;

            // Initial velocities
            this.velocities[i3] = 0;
            this.velocities[i3 + 1] = 0;
            this.velocities[i3 + 2] = 0;

            // Random color from palette
            const color = cyberpunkColors[Math.floor(Math.random() * cyberpunkColors.length)];
            this.colors[i3] = color.r;
            this.colors[i3 + 1] = color.g;
            this.colors[i3 + 2] = color.b;

            this.originalColors[i3] = color.r;
            this.originalColors[i3 + 1] = color.g;
            this.originalColors[i3 + 2] = color.b;

            // Random sizes
            this.sizes[i] = Math.random() * 3 + 1;
        }

        // Set geometry attributes
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

        // Custom shader material for glowing particles
        this.material = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 },
                pixelRatio: { value: this.renderer.getPixelRatio() }
            },
            vertexShader: `
                attribute float size;
                attribute vec3 color;
                varying vec3 vColor;
                varying float vSize;
                uniform float time;
                uniform float pixelRatio;

                void main() {
                    vColor = color;
                    vSize = size;

                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

                    // Pulsating size effect
                    float pulse = 1.0 + 0.3 * sin(time * 3.0 + position.x * 0.01);
                    gl_PointSize = size * pulse * pixelRatio * (300.0 / -mvPosition.z);

                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                varying float vSize;
                uniform float time;

                void main() {
                    // Create circular particle with soft edges
                    vec2 center = gl_PointCoord - vec2(0.5);
                    float dist = length(center);

                    if (dist > 0.5) discard;

                    // Glow effect
                    float glow = 1.0 - dist * 2.0;
                    glow = pow(glow, 1.5);

                    // Color with glow
                    vec3 glowColor = vColor * glow;

                    // Add white core
                    float core = 1.0 - smoothstep(0.0, 0.15, dist);
                    glowColor += vec3(1.0) * core * 0.5;

                    // Flicker effect
                    float flicker = 0.9 + 0.1 * sin(time * 10.0 + vSize * 100.0);

                    gl_FragColor = vec4(glowColor * flicker, glow);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        // Create points
        this.particles = new THREE.Points(this.geometry, this.material);
        this.scene.add(this.particles);
    }

    addGlowEffect() {
        // Add ambient particles for atmosphere
        const ambientGeometry = new THREE.BufferGeometry();
        const ambientCount = 500;
        const ambientPositions = new Float32Array(ambientCount * 3);
        const ambientColors = new Float32Array(ambientCount * 3);

        for (let i = 0; i < ambientCount; i++) {
            const i3 = i * 3;
            ambientPositions[i3] = (Math.random() - 0.5) * 1000;
            ambientPositions[i3 + 1] = (Math.random() - 0.5) * 600;
            ambientPositions[i3 + 2] = (Math.random() - 0.5) * 400 - 100;

            // Dim cyan/magenta colors
            const isCyan = Math.random() > 0.5;
            ambientColors[i3] = isCyan ? 0 : 0.5;
            ambientColors[i3 + 1] = isCyan ? 0.5 : 0;
            ambientColors[i3 + 2] = 0.5;
        }

        ambientGeometry.setAttribute('position', new THREE.BufferAttribute(ambientPositions, 3));
        ambientGeometry.setAttribute('color', new THREE.BufferAttribute(ambientColors, 3));

        const ambientMaterial = new THREE.PointsMaterial({
            size: 2,
            vertexColors: true,
            transparent: true,
            opacity: 0.3,
            blending: THREE.AdditiveBlending
        });

        this.ambientParticles = new THREE.Points(ambientGeometry, ambientMaterial);
        this.scene.add(this.ambientParticles);
    }

    addEventListeners() {
        // Mouse move
        window.addEventListener('mousemove', (e) => {
            // Convert to normalized device coordinates
            this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
            this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        });

        // Touch support
        window.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                this.mouse.x = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
                this.mouse.y = -(e.touches[0].clientY / window.innerHeight) * 2 + 1;
            }
        });

        // Resize
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    updateParticles() {
        const { attractionForce, repulsionForce, repulsionRadius, friction,
                fluidWaveStrength, fluidWaveSpeed, returnSpeed } = this.physics;

        // Convert mouse to world coordinates
        const mouseWorld = new THREE.Vector3(
            this.mouse.x * 400,
            this.mouse.y * 300,
            0
        );

        for (let i = 0; i < this.PARTICLE_COUNT; i++) {
            const i3 = i * 3;

            // Current position
            const px = this.positions[i3];
            const py = this.positions[i3 + 1];
            const pz = this.positions[i3 + 2];

            // Target position
            const tx = this.targetPositions[i3];
            const ty = this.targetPositions[i3 + 1];
            const tz = this.targetPositions[i3 + 2];

            // Distance to mouse
            const dx = px - mouseWorld.x;
            const dy = py - mouseWorld.y;
            const distToMouse = Math.sqrt(dx * dx + dy * dy);

            // Repulsion force from mouse
            if (distToMouse < repulsionRadius && distToMouse > 0) {
                const force = repulsionForce / (distToMouse * distToMouse);
                const angle = Math.atan2(dy, dx);

                this.velocities[i3] += Math.cos(angle) * force;
                this.velocities[i3 + 1] += Math.sin(angle) * force;
                this.velocities[i3 + 2] += (Math.random() - 0.5) * force * 0.5;

                // Color shift when disturbed - more intense colors
                this.colors[i3] = Math.min(1, this.originalColors[i3] + 0.5);
                this.colors[i3 + 1] = Math.min(1, this.originalColors[i3 + 1] + 0.3);
                this.colors[i3 + 2] = Math.min(1, this.originalColors[i3 + 2] + 0.5);
            } else {
                // Gradually return to original color
                this.colors[i3] += (this.originalColors[i3] - this.colors[i3]) * 0.05;
                this.colors[i3 + 1] += (this.originalColors[i3 + 1] - this.colors[i3 + 1]) * 0.05;
                this.colors[i3 + 2] += (this.originalColors[i3 + 2] - this.colors[i3 + 2]) * 0.05;
            }

            // Attraction force towards target (spring)
            const attractX = (tx - px) * attractionForce;
            const attractY = (ty - py) * attractionForce;
            const attractZ = (tz - pz) * attractionForce;

            this.velocities[i3] += attractX;
            this.velocities[i3 + 1] += attractY;
            this.velocities[i3 + 2] += attractZ;

            // Fluid wave effect
            const waveX = Math.sin(this.time * fluidWaveSpeed + py * 0.01) * fluidWaveStrength;
            const waveY = Math.cos(this.time * fluidWaveSpeed + px * 0.01) * fluidWaveStrength;
            const waveZ = Math.sin(this.time * fluidWaveSpeed * 0.5 + (px + py) * 0.005) * fluidWaveStrength * 0.5;

            this.velocities[i3] += waveX;
            this.velocities[i3 + 1] += waveY;
            this.velocities[i3 + 2] += waveZ;

            // Apply friction
            this.velocities[i3] *= friction;
            this.velocities[i3 + 1] *= friction;
            this.velocities[i3 + 2] *= friction;

            // Update positions
            this.positions[i3] += this.velocities[i3];
            this.positions[i3 + 1] += this.velocities[i3 + 1];
            this.positions[i3 + 2] += this.velocities[i3 + 2];
        }

        // Mark attributes for update
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.color.needsUpdate = true;
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        this.time += 16; // Approximate 60fps
        this.material.uniforms.time.value = this.time * 0.001;

        // Update particle physics
        this.updateParticles();

        // Rotate ambient particles slowly
        if (this.ambientParticles) {
            this.ambientParticles.rotation.y += 0.0002;
            this.ambientParticles.rotation.x += 0.0001;
        }

        // Subtle camera movement
        this.camera.position.x = Math.sin(this.time * 0.0001) * 20;
        this.camera.position.y = Math.cos(this.time * 0.00015) * 10;
        this.camera.lookAt(0, 0, 0);

        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new CyberpunkParticleSystem();
});
