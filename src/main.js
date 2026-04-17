import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class FluidSimulator {
    constructor() {
        this.container = document.getElementById('container');
        this.particles = [];
        this.simMode = 'water';
        this.particleCount = 8000;
        this.gravity = 0.5;
        this.viscosity = 0.3;
        this.turbulence = 0.4;
        this.isPaused = false;
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        this.mouse = new THREE.Vector2();
        this.mouseWorld = new THREE.Vector3();
        this.raycaster = new THREE.Raycaster();
        
        this.init();
        this.createParticles();
        this.setupEventListeners();
        this.animate();
    }
    
    init() {
        this.scene = new THREE.Scene();
        
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 20, 60);
        
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x000011);
        this.container.appendChild(this.renderer.domElement);
        
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambientLight);
        
        const pointLight = new THREE.PointLight(0x00bcd4, 1, 100);
        pointLight.position.set(0, 30, 0);
        this.scene.add(pointLight);
        
        this.createContainer();
        
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    createContainer() {
        const geometry = new THREE.BoxGeometry(50, 30, 50);
        const edges = new THREE.EdgesGeometry(geometry);
        const material = new THREE.LineBasicMaterial({ 
            color: 0x00bcd4, 
            transparent: true, 
            opacity: 0.3 
        });
        this.containerBox = new THREE.LineSegments(edges, material);
        this.scene.add(this.containerBox);
    }
    
    createParticles() {
        if (this.particleSystem) {
            this.scene.remove(this.particleSystem);
            this.particleSystem.geometry.dispose();
            this.particleSystem.material.dispose();
        }
        
        this.particles = [];
        const positions = new Float32Array(this.particleCount * 3);
        const colors = new Float32Array(this.particleCount * 3);
        const velocities = new Float32Array(this.particleCount * 3);
        
        for (let i = 0; i < this.particleCount; i++) {
            const x = (Math.random() - 0.5) * 40;
            const y = Math.random() * 20 + 5;
            const z = (Math.random() - 0.5) * 40;
            
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            
            velocities[i * 3] = (Math.random() - 0.5) * 0.5;
            velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.5;
            velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
            
            const color = this.getParticleColor(y / 25);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
            
            this.particles.push({
                position: new THREE.Vector3(x, y, z),
                velocity: new THREE.Vector3(
                    velocities[i * 3],
                    velocities[i * 3 + 1],
                    velocities[i * 3 + 2]
                ),
                life: 1
            });
        }
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.userData.velocities = velocities;
        
        const material = new THREE.PointsMaterial({
            size: 0.3,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        
        this.particleSystem = new THREE.Points(geometry, material);
        this.scene.add(this.particleSystem);
        
        this.updateInfo();
    }
    
    getParticleColor(t) {
        const modes = {
            water: () => new THREE.Color().setHSL(0.55, 0.8, 0.4 + t * 0.3),
            smoke: () => new THREE.Color().setHSL(0, 0, 0.3 + t * 0.4),
            fire: () => new THREE.Color().setHSL(0.05 - t * 0.05, 1, 0.5),
            galaxy: () => new THREE.Color().setHSL(0.7 + Math.random() * 0.3, 0.8, 0.5)
        };
        
        return modes[this.simMode]();
    }
    
    updateParticles(deltaTime) {
        if (this.isPaused) return;
        
        const positions = this.particleSystem.geometry.attributes.position.array;
        const colors = this.particleSystem.geometry.attributes.color.array;
        const dt = Math.min(deltaTime, 0.05);
        
        for (let i = 0; i < this.particleCount; i++) {
            const particle = this.particles[i];
            
            switch (this.simMode) {
                case 'water':
                    this.updateWaterParticle(particle, dt);
                    break;
                case 'smoke':
                    this.updateSmokeParticle(particle, dt);
                    break;
                case 'fire':
                    this.updateFireParticle(particle, dt);
                    break;
                case 'galaxy':
                    this.updateGalaxyParticle(particle, dt);
                    break;
            }
            
            positions[i * 3] = particle.position.x;
            positions[i * 3 + 1] = particle.position.y;
            positions[i * 3 + 2] = particle.position.z;
            
            const color = this.getParticleColor(particle.position.y / 25);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.geometry.attributes.color.needsUpdate = true;
    }
    
    updateWaterParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 10;
        
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        
        if (particle.position.y < -14) {
            particle.position.y = -14;
            particle.velocity.y *= -0.5;
        }
        
        if (Math.abs(particle.position.x) > 24) {
            particle.position.x = Math.sign(particle.position.x) * 24;
            particle.velocity.x *= -0.5;
        }
        
        if (Math.abs(particle.position.z) > 24) {
            particle.position.z = Math.sign(particle.position.z) * 24;
            particle.velocity.z *= -0.5;
        }
    }
    
    updateSmokeParticle(particle, dt) {
        particle.velocity.y += 0.1 * dt * 10;
        
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 2;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 2;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.5);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        
        if (particle.position.y > 15) {
            particle.position.y = -14;
            particle.velocity.set(
                (Math.random() - 0.5) * 0.5,
                0.5,
                (Math.random() - 0.5) * 0.5
            );
        }
        
        if (Math.abs(particle.position.x) > 24) {
            particle.position.x = Math.sign(particle.position.x) * 24;
            particle.velocity.x *= -0.3;
        }
        
        if (Math.abs(particle.position.z) > 24) {
            particle.position.z = Math.sign(particle.position.z) * 24;
            particle.velocity.z *= -0.3;
        }
    }
    
    updateFireParticle(particle, dt) {
        particle.velocity.y += 0.2 * dt * 10;
        
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 3;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 3;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.3);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        
        if (particle.position.y > 15) {
            particle.position.y = -14;
            particle.position.x = (Math.random() - 0.5) * 10;
            particle.position.z = (Math.random() - 0.5) * 10;
            particle.velocity.set(
                (Math.random() - 0.5) * 0.5,
                0.5,
                (Math.random() - 0.5) * 0.5
            );
        }
        
        if (Math.abs(particle.position.x) > 24) {
            particle.position.x = Math.sign(particle.position.x) * 24;
            particle.velocity.x *= -0.2;
        }
        
        if (Math.abs(particle.position.z) > 24) {
            particle.position.z = Math.sign(particle.position.z) * 24;
            particle.velocity.z *= -0.2;
        }
    }
    
    updateGalaxyParticle(particle, dt) {
        const time = this.clock.getElapsedTime();
        const dist = particle.position.length();
        const angle = Math.atan2(particle.position.z, particle.position.x);
        
        const orbitSpeed = (1 / (dist + 1)) * this.gravity * 2;
        const newAngle = angle + orbitSpeed * dt;
        
        particle.position.x = dist * Math.cos(newAngle);
        particle.position.z = dist * Math.sin(newAngle);
        
        particle.velocity.y += (Math.random() - 0.5) * this.turbulence * dt;
        particle.position.y += particle.velocity.y * dt;
        
        if (Math.abs(particle.position.y) > 10) {
            particle.velocity.y *= -0.5;
        }
        
        particle.position.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.position.z += (Math.random() - 0.5) * this.turbulence * dt;
    }
    
    setupEventListeners() {
        document.getElementById('simMode').addEventListener('change', (e) => {
            this.simMode = e.target.value;
            this.createParticles();
        });
        
        document.getElementById('particleCount').addEventListener('input', (e) => {
            this.particleCount = parseInt(e.target.value);
        });
        
        document.getElementById('particleCount').addEventListener('change', () => {
            this.createParticles();
        });
        
        document.getElementById('gravity').addEventListener('input', (e) => {
            this.gravity = parseFloat(e.target.value);
        });
        
        document.getElementById('viscosity').addEventListener('input', (e) => {
            this.viscosity = parseFloat(e.target.value);
        });
        
        document.getElementById('turbulence').addEventListener('input', (e) => {
            this.turbulence = parseFloat(e.target.value);
        });
        
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.createParticles();
        });
        
        document.getElementById('pauseBtn').addEventListener('click', (e) => {
            this.isPaused = !this.isPaused;
            e.target.classList.toggle('active');
        });
    }
    
    updateInfo() {
        document.getElementById('particleInfo').textContent = `粒子: ${this.particleCount}`;
    }
    
    updateFPS() {
        this.frameCount++;
        const currentTime = performance.now();
        
        if (currentTime - this.lastTime >= 1000) {
            document.getElementById('fps').textContent = `FPS: ${this.frameCount}`;
            this.frameCount = 0;
            this.lastTime = currentTime;
        }
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const deltaTime = this.clock.getDelta();
        
        this.updateParticles(deltaTime);
        this.controls.update();
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new FluidSimulator();
