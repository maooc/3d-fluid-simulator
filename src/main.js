import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const FLUID_PRESETS = {
    water: {
        name: '水流',
        gravity: 0.5,
        viscosity: 0.3,
        turbulence: 0.4,
        particleSize: 0.3,
        colorMode: 'water',
        description: '清澈的水流效果'
    },
    smoke: {
        name: '烟雾',
        gravity: -0.1,
        viscosity: 0.2,
        turbulence: 0.6,
        particleSize: 0.4,
        colorMode: 'smoke',
        description: '轻盈的烟雾效果'
    },
    fire: {
        name: '火焰',
        gravity: -0.2,
        viscosity: 0.1,
        turbulence: 0.8,
        particleSize: 0.35,
        colorMode: 'fire',
        description: '炽热的火焰效果'
    },
    galaxy: {
        name: '星系',
        gravity: 0.3,
        viscosity: 0.5,
        turbulence: 0.3,
        particleSize: 0.25,
        colorMode: 'galaxy',
        description: '旋转的星系效果'
    },
    honey: {
        name: '蜂蜜',
        gravity: 0.3,
        viscosity: 0.95,
        turbulence: 0.05,
        particleSize: 0.5,
        colorMode: 'honey',
        description: '粘稠的蜂蜜效果，流动缓慢'
    },
    lava: {
        name: '岩浆',
        gravity: 0.2,
        viscosity: 0.7,
        turbulence: 0.15,
        particleSize: 0.6,
        colorMode: 'lava',
        description: '炽热粘稠的岩浆效果'
    },
    nebula: {
        name: '星云',
        gravity: 0.05,
        viscosity: 0.4,
        turbulence: 0.5,
        particleSize: 0.8,
        colorMode: 'nebula',
        description: '梦幻的星云效果'
    },
    fireworks: {
        name: '烟花',
        gravity: 0.8,
        viscosity: 0.05,
        turbulence: 0.9,
        particleSize: 0.3,
        colorMode: 'fireworks',
        description: '绚丽的烟花效果'
    }
};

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
        
        this.interactionMode = 'view';
        this.emitters = [];
        this.obstacles = [];
        this.flowDirection = new THREE.Vector3(0, -1, 0);
        this.isDragging = false;
        this.dragStart = new THREE.Vector3();
        this.dragEnd = new THREE.Vector3();
        this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.previewMesh = null;
        this.directionArrow = null;
        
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
        this.createInteractionPlane();
        this.createDirectionArrow();
        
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
    
    createInteractionPlane() {
        const geometry = new THREE.PlaneGeometry(50, 50);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0x00bcd4, 
            transparent: true, 
            opacity: 0.05,
            side: THREE.DoubleSide
        });
        this.interactionPlane = new THREE.Mesh(geometry, material);
        this.interactionPlane.rotation.x = -Math.PI / 2;
        this.interactionPlane.visible = false;
        this.scene.add(this.interactionPlane);
    }
    
    createDirectionArrow() {
        const dir = this.flowDirection.clone().normalize();
        const origin = new THREE.Vector3(0, 0, 0);
        const length = 5;
        const color = 0x00ff00;
        this.directionArrow = new THREE.ArrowHelper(dir, origin, length, color, 1, 0.5);
        this.directionArrow.visible = false;
        this.scene.add(this.directionArrow);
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
                life: 1,
                emitterId: -1
            });
        }
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.userData.velocities = velocities;
        
        const preset = FLUID_PRESETS[this.simMode];
        const material = new THREE.PointsMaterial({
            size: preset.particleSize,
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
            galaxy: () => new THREE.Color().setHSL(0.7 + Math.random() * 0.3, 0.8, 0.5),
            honey: () => new THREE.Color().setHSL(0.1, 0.9, 0.5 + t * 0.2),
            lava: () => new THREE.Color().setHSL(0.02 + t * 0.03, 1, 0.4 + t * 0.3),
            nebula: () => {
                const hues = [0.7, 0.8, 0.85, 0.55, 0.6];
                return new THREE.Color().setHSL(
                    hues[Math.floor(Math.random() * hues.length)],
                    0.7 + Math.random() * 0.3,
                    0.4 + t * 0.4
                );
            },
            fireworks: () => {
                const hues = [0, 0.1, 0.2, 0.5, 0.8, 0.9];
                return new THREE.Color().setHSL(
                    hues[Math.floor(Math.random() * hues.length)],
                    1,
                    0.5 + t * 0.3
                );
            }
        };
        
        return modes[this.simMode]();
    }
    
    updateParticles(deltaTime) {
        if (this.isPaused) return;
        
        const positions = this.particleSystem.geometry.attributes.position.array;
        const colors = this.particleSystem.geometry.attributes.color.array;
        const dt = Math.min(deltaTime, 0.05);
        
        this.emitParticlesFromEmitters(dt);
        
        for (let i = 0; i < this.particleCount; i++) {
            const particle = this.particles[i];
            
            this.applyFlowDirection(particle, dt);
            this.applyObstacleCollision(particle);
            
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
                case 'honey':
                    this.updateHoneyParticle(particle, dt);
                    break;
                case 'lava':
                    this.updateLavaParticle(particle, dt);
                    break;
                case 'nebula':
                    this.updateNebulaParticle(particle, dt);
                    break;
                case 'fireworks':
                    this.updateFireworksParticle(particle, dt);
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
    
    applyFlowDirection(particle, dt) {
        if (this.flowDirection.length() > 0.1) {
            const flowForce = this.flowDirection.clone().multiplyScalar(this.gravity * dt * 5);
            particle.velocity.add(flowForce);
        }
    }
    
    applyObstacleCollision(particle) {
        for (const obstacle of this.obstacles) {
            const obstaclePos = obstacle.position;
            const halfSize = obstacle.size.clone().multiplyScalar(0.5);
            
            const min = obstaclePos.clone().sub(halfSize);
            const max = obstaclePos.clone().add(halfSize);
            
            if (particle.position.x >= min.x && particle.position.x <= max.x &&
                particle.position.y >= min.y && particle.position.y <= max.y &&
                particle.position.z >= min.z && particle.position.z <= max.z) {
                
                const dx = Math.min(particle.position.x - min.x, max.x - particle.position.x);
                const dy = Math.min(particle.position.y - min.y, max.y - particle.position.y);
                const dz = Math.min(particle.position.z - min.z, max.z - particle.position.z);
                
                if (dx <= dy && dx <= dz) {
                    if (particle.position.x < obstaclePos.x) {
                        particle.position.x = min.x - 0.1;
                    } else {
                        particle.position.x = max.x + 0.1;
                    }
                    particle.velocity.x *= -0.5;
                } else if (dy <= dx && dy <= dz) {
                    if (particle.position.y < obstaclePos.y) {
                        particle.position.y = min.y - 0.1;
                    } else {
                        particle.position.y = max.y + 0.1;
                    }
                    particle.velocity.y *= -0.5;
                } else {
                    if (particle.position.z < obstaclePos.z) {
                        particle.position.z = min.z - 0.1;
                    } else {
                        particle.position.z = max.z + 0.1;
                    }
                    particle.velocity.z *= -0.5;
                }
                
                particle.velocity.multiplyScalar(0.8);
            }
        }
    }
    
    emitParticlesFromEmitters(dt) {
        for (const emitter of this.emitters) {
            if (!emitter.active) continue;
            
            const emitCount = Math.floor(emitter.rate * dt * 100);
            
            for (let i = 0; i < emitCount; i++) {
                const particleIndex = this.findInactiveParticle();
                if (particleIndex === -1) break;
                
                const particle = this.particles[particleIndex];
                const spread = emitter.spread || 2;
                
                particle.position.set(
                    emitter.position.x + (Math.random() - 0.5) * spread,
                    emitter.position.y + (Math.random() - 0.5) * spread,
                    emitter.position.z + (Math.random() - 0.5) * spread
                );
                
                const velocity = emitter.direction.clone();
                velocity.x += (Math.random() - 0.5) * 0.5;
                velocity.y += (Math.random() - 0.5) * 0.5;
                velocity.z += (Math.random() - 0.5) * 0.5;
                velocity.multiplyScalar(emitter.speed || 2);
                
                particle.velocity.copy(velocity);
                particle.life = 1;
                particle.emitterId = emitter.id;
            }
        }
    }
    
    findInactiveParticle() {
        for (let i = 0; i < this.particles.length; i++) {
            if (this.particles[i].life <= 0 || this.particles[i].position.y < -20) {
                return i;
            }
        }
        return -1;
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
    
    updateHoneyParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 5;
        
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 0.5;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 0.5;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.8);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 5));
        
        if (particle.position.y < -14) {
            particle.position.y = -14;
            particle.velocity.y *= -0.2;
            particle.velocity.multiplyScalar(0.5);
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
    
    updateLavaParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 6;
        
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.6);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 6));
        
        if (particle.position.y < -14) {
            particle.position.y = -14;
            particle.velocity.y *= -0.3;
            particle.velocity.multiplyScalar(0.7);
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
    
    updateNebulaParticle(particle, dt) {
        const time = this.clock.getElapsedTime();
        
        particle.velocity.x += Math.sin(time + particle.position.y * 0.1) * this.turbulence * dt * 0.5;
        particle.velocity.z += Math.cos(time + particle.position.x * 0.1) * this.turbulence * dt * 0.5;
        particle.velocity.y += (Math.random() - 0.5) * this.turbulence * dt * 0.3;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.3);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 3));
        
        const dist = particle.position.length();
        if (dist > 30) {
            particle.position.normalize().multiplyScalar(30);
            particle.velocity.multiplyScalar(-0.3);
        }
        
        if (particle.position.y < -14) {
            particle.position.y = -14;
            particle.velocity.y *= -0.5;
        }
    }
    
    updateFireworksParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 15;
        
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 5;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 5;
        
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.5);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 15));
        
        particle.life -= dt * 0.5;
        
        if (particle.position.y < -14 || particle.life <= 0) {
            particle.position.set(
                (Math.random() - 0.5) * 20,
                15,
                (Math.random() - 0.5) * 20
            );
            
            const angle = Math.random() * Math.PI * 2;
            const speed = 3 + Math.random() * 5;
            particle.velocity.set(
                Math.cos(angle) * speed,
                -speed * 0.5,
                Math.sin(angle) * speed
            );
            particle.life = 1;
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
    
    setupEventListeners() {
        document.getElementById('interactionMode').addEventListener('change', (e) => {
            this.interactionMode = e.target.value;
            this.updateModeInfo();
            this.updateInteractionState();
        });
        
        document.getElementById('presetSelect').addEventListener('change', (e) => {
            this.applyPreset(e.target.value);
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
        
        document.getElementById('clearObstaclesBtn').addEventListener('click', () => {
            this.clearObstacles();
        });
        
        document.getElementById('clearEmittersBtn').addEventListener('click', () => {
            this.clearEmitters();
        });
        
        this.renderer.domElement.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.renderer.domElement.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.renderer.domElement.addEventListener('mouseup', (e) => this.onMouseUp(e));
        
        this.updateModeInfo();
    }
    
    updateModeInfo() {
        const modeNames = {
            view: '观察',
            emitter: '创建发射源',
            obstacle: '设置障碍物',
            direction: '调整流向'
        };
        document.getElementById('modeInfo').textContent = `模式: ${modeNames[this.interactionMode]}`;
    }
    
    updateInteractionState() {
        this.controls.enabled = this.interactionMode === 'view';
        this.interactionPlane.visible = this.interactionMode !== 'view';
        this.directionArrow.visible = this.interactionMode === 'direction';
        
        if (this.previewMesh) {
            this.scene.remove(this.previewMesh);
            this.previewMesh = null;
        }
    }
    
    applyPreset(presetName) {
        const preset = FLUID_PRESETS[presetName];
        if (!preset) return;
        
        this.simMode = presetName;
        this.gravity = preset.gravity;
        this.viscosity = preset.viscosity;
        this.turbulence = preset.turbulence;
        
        document.getElementById('gravity').value = preset.gravity;
        document.getElementById('viscosity').value = preset.viscosity;
        document.getElementById('turbulence').value = preset.turbulence;
        
        this.particleSystem.material.size = preset.particleSize;
        
        this.createParticles();
        
        this.showTooltip(`已应用预设: ${preset.name}\n${preset.description}`);
    }
    
    onMouseDown(event) {
        if (this.interactionMode === 'view') return;
        
        this.updateMousePosition(event);
        this.isDragging = true;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersectPoint = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(this.dragPlane, intersectPoint);
        
        this.dragStart.copy(intersectPoint);
        this.dragEnd.copy(intersectPoint);
        
        if (this.interactionMode === 'emitter') {
            this.createEmitterPreview();
        } else if (this.interactionMode === 'obstacle') {
            this.createObstaclePreview();
        } else if (this.interactionMode === 'direction') {
            this.directionArrow.position.copy(intersectPoint);
            this.directionArrow.visible = true;
        }
    }
    
    onMouseMove(event) {
        if (!this.isDragging || this.interactionMode === 'view') return;
        
        this.updateMousePosition(event);
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersectPoint = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(this.dragPlane, intersectPoint);
        
        this.dragEnd.copy(intersectPoint);
        
        if (this.interactionMode === 'emitter' && this.previewMesh) {
            const distance = this.dragStart.distanceTo(this.dragEnd);
            const scale = Math.max(1, distance);
            this.previewMesh.scale.setScalar(scale);
            this.previewMesh.position.copy(this.dragStart);
        } else if (this.interactionMode === 'obstacle' && this.previewMesh) {
            const size = new THREE.Vector3().subVectors(this.dragEnd, this.dragStart);
            this.previewMesh.scale.set(
                Math.abs(size.x) || 1,
                Math.abs(size.y) || 1,
                Math.abs(size.z) || 1
            );
            this.previewMesh.position.copy(this.dragStart).add(size.multiplyScalar(0.5));
        } else if (this.interactionMode === 'direction') {
            const direction = new THREE.Vector3().subVectors(this.dragEnd, this.dragStart).normalize();
            if (direction.length() > 0.1) {
                this.flowDirection.copy(direction);
                this.directionArrow.setDirection(direction);
            }
        }
    }
    
    onMouseUp(event) {
        if (!this.isDragging || this.interactionMode === 'view') return;
        
        this.isDragging = false;
        
        if (this.interactionMode === 'emitter') {
            this.createEmitter();
        } else if (this.interactionMode === 'obstacle') {
            this.createObstacle();
        }
        
        if (this.previewMesh) {
            this.scene.remove(this.previewMesh);
            this.previewMesh = null;
        }
    }
    
    updateMousePosition(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }
    
    createEmitterPreview() {
        const geometry = new THREE.SphereGeometry(1, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.5,
            wireframe: true
        });
        this.previewMesh = new THREE.Mesh(geometry, material);
        this.previewMesh.position.copy(this.dragStart);
        this.scene.add(this.previewMesh);
    }
    
    createEmitter() {
        const distance = this.dragStart.distanceTo(this.dragEnd);
        const scale = Math.max(1, distance);
        
        const emitter = {
            id: Date.now(),
            position: this.dragStart.clone(),
            direction: this.flowDirection.clone().normalize(),
            speed: 2,
            spread: scale,
            rate: 0.5,
            active: true
        };
        
        this.emitters.push(emitter);
        
        const geometry = new THREE.SphereGeometry(0.5, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.8
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(emitter.position);
        mesh.userData.emitterId = emitter.id;
        this.scene.add(mesh);
        emitter.mesh = mesh;
        
        this.showTooltip(`已创建发射源\n位置: (${emitter.position.x.toFixed(1)}, ${emitter.position.y.toFixed(1)}, ${emitter.position.z.toFixed(1)})`);
    }
    
    createObstaclePreview() {
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshBasicMaterial({
            color: 0xff6666,
            transparent: true,
            opacity: 0.5,
            wireframe: true
        });
        this.previewMesh = new THREE.Mesh(geometry, material);
        this.previewMesh.position.copy(this.dragStart);
        this.scene.add(this.previewMesh);
    }
    
    createObstacle() {
        const size = new THREE.Vector3().subVectors(this.dragEnd, this.dragStart);
        const obstacle = {
            id: Date.now(),
            position: this.dragStart.clone().add(size.clone().multiplyScalar(0.5)),
            size: new THREE.Vector3(
                Math.abs(size.x) || 1,
                Math.abs(size.y) || 1,
                Math.abs(size.z) || 1
            )
        };
        
        this.obstacles.push(obstacle);
        
        const geometry = new THREE.BoxGeometry(obstacle.size.x, obstacle.size.y, obstacle.size.z);
        const material = new THREE.MeshBasicMaterial({
            color: 0xff6666,
            transparent: true,
            opacity: 0.4
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(obstacle.position);
        this.scene.add(mesh);
        obstacle.mesh = mesh;
        
        this.showTooltip(`已创建障碍物\n大小: (${obstacle.size.x.toFixed(1)}, ${obstacle.size.y.toFixed(1)}, ${obstacle.size.z.toFixed(1)})`);
    }
    
    clearObstacles() {
        for (const obstacle of this.obstacles) {
            if (obstacle.mesh) {
                this.scene.remove(obstacle.mesh);
            }
        }
        this.obstacles = [];
        this.showTooltip('已清除所有障碍物');
    }
    
    clearEmitters() {
        for (const emitter of this.emitters) {
            if (emitter.mesh) {
                this.scene.remove(emitter.mesh);
            }
        }
        this.emitters = [];
        this.showTooltip('已清除所有发射源');
    }
    
    showTooltip(text) {
        const tooltip = document.getElementById('tooltip');
        tooltip.textContent = text;
        tooltip.style.display = 'block';
        tooltip.style.left = '50%';
        tooltip.style.top = '50%';
        tooltip.style.transform = 'translate(-50%, -50%)';
        
        setTimeout(() => {
            tooltip.style.display = 'none';
        }, 2000);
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
