import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const FLUID_PRESETS = {
    water: {
        name: '清水',
        gravity: 0.5,
        viscosity: 0.3,
        turbulence: 0.4,
        particleSize: 0.3,
        colorScheme: (t) => new THREE.Color().setHSL(0.55, 0.8, 0.4 + t * 0.3),
        updateType: 'water',
        emitRate: 0
    },
    honey: {
        name: '蜂蜜',
        gravity: 0.3,
        viscosity: 0.8,
        turbulence: 0.1,
        particleSize: 0.4,
        colorScheme: (t) => new THREE.Color().setHSL(0.1, 0.9, 0.3 + t * 0.2),
        updateType: 'viscous',
        emitRate: 0
    },
    magma: {
        name: '岩浆',
        gravity: 0.6,
        viscosity: 0.5,
        turbulence: 0.6,
        particleSize: 0.5,
        colorScheme: (t) => new THREE.Color().setHSL(0.03 + t * 0.02, 1, 0.4 + t * 0.2),
        updateType: 'magma',
        emitRate: 0
    },
    nebula: {
        name: '星云',
        gravity: 0.1,
        viscosity: 0.1,
        turbulence: 0.8,
        particleSize: 0.6,
        colorScheme: () => new THREE.Color().setHSL(0.6 + Math.random() * 0.4, 0.7, 0.4 + Math.random() * 0.3),
        updateType: 'nebula',
        emitRate: 0
    },
    fireworks: {
        name: '烟花',
        gravity: 0.4,
        viscosity: 0.2,
        turbulence: 0.5,
        particleSize: 0.25,
        colorScheme: () => new THREE.Color().setHSL(Math.random(), 1, 0.6),
        updateType: 'fireworks',
        emitRate: 0
    },
    smoke: {
        name: '烟雾',
        gravity: -0.2,
        viscosity: 0.4,
        turbulence: 0.6,
        particleSize: 0.5,
        colorScheme: (t) => new THREE.Color().setHSL(0, 0, 0.3 + t * 0.4),
        updateType: 'smoke',
        emitRate: 0
    },
    fire: {
        name: '火焰',
        gravity: -0.3,
        viscosity: 0.3,
        turbulence: 0.8,
        particleSize: 0.35,
        colorScheme: (t) => new THREE.Color().setHSL(0.05 - t * 0.05, 1, 0.5),
        updateType: 'fire',
        emitRate: 0
    },
    galaxy: {
        name: '星系',
        gravity: 0.5,
        viscosity: 0.05,
        turbulence: 0.3,
        particleSize: 0.2,
        colorScheme: () => new THREE.Color().setHSL(0.7 + Math.random() * 0.3, 0.8, 0.5),
        updateType: 'galaxy',
        emitRate: 0
    }
};

class FluidSimulator {
    constructor() {
        this.container = document.getElementById('container');
        this.particles = [];
        this.emitters = [];
        this.obstacles = [];
        this.flowVectors = [];
        
        this.currentPreset = 'water';
        this.interactionMode = 'emitter';
        this.isDragging = false;
        this.dragStart = new THREE.Vector3();
        
        this.particleCount = 8000;
        this.gravity = 0.5;
        this.viscosity = 0.3;
        this.turbulence = 0.4;
        this.particleSize = 0.3;
        
        this.isPaused = false;
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        this.mouse = new THREE.Vector2();
        this.mouseWorld = new THREE.Vector3();
        this.raycaster = new THREE.Raycaster();
        
        this.init();
        this.applyPreset('water');
        this.createParticles();
        this.setupEventListeners();
        this.setupMouseInteraction();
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
        const geometry = new THREE.PlaneGeometry(50, 30);
        const material = new THREE.MeshBasicMaterial({ 
            transparent: true, 
            opacity: 0, 
            side: THREE.DoubleSide 
        });
        this.interactionPlane = new THREE.Mesh(geometry, material);
        this.interactionPlane.rotation.x = -Math.PI / 2;
        this.interactionPlane.position.y = 0;
        this.scene.add(this.interactionPlane);
    }
    
    applyPreset(presetKey) {
        const preset = FLUID_PRESETS[presetKey];
        if (!preset) return;
        
        this.currentPreset = presetKey;
        this.updateType = preset.updateType;
        this.gravity = preset.gravity;
        this.viscosity = preset.viscosity;
        this.turbulence = preset.turbulence;
        this.particleSize = preset.particleSize;
        this.colorScheme = preset.colorScheme;
        
        document.getElementById('gravity').value = preset.gravity;
        document.getElementById('viscosity').value = preset.viscosity;
        document.getElementById('turbulence').value = preset.turbulence;
        
        this.createParticles();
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
        
        for (let i = 0; i < this.particleCount; i++) {
            const x = (Math.random() - 0.5) * 40;
            const y = Math.random() * 20 + 5;
            const z = (Math.random() - 0.5) * 40;
            
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            
            const color = this.colorScheme ? this.colorScheme(y / 25) : new THREE.Color().setHSL(0.55, 0.8, 0.5);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
            
            this.particles.push({
                position: new THREE.Vector3(x, y, z),
                velocity: new THREE.Vector3(
                    (Math.random() - 0.5) * 0.5,
                    (Math.random() - 0.5) * 0.5,
                    (Math.random() - 0.5) * 0.5
                ),
                life: 1,
                active: true
            });
        }
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const material = new THREE.PointsMaterial({
            size: this.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        
        this.particleSystem = new THREE.Points(geometry, material);
        this.scene.add(this.particleSystem);
        
        this.updateInfo();
    }
    
    setupMouseInteraction() {
        const domElement = this.renderer.domElement;
        
        domElement.addEventListener('mousedown', (e) => this.onMouseDown(e));
        domElement.addEventListener('mousemove', (e) => this.onMouseMove(e));
        domElement.addEventListener('mouseup', (e) => this.onMouseUp(e));
        domElement.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.clearInteractions();
        });
    }
    
    onMouseDown(e) {
        if (e.button !== 0) return;
        
        this.updateMousePosition(e);
        this.isDragging = true;
        this.dragStart.copy(this.mouseWorld);
        
        if (this.interactionMode === 'emitter') {
            this.createEmitter(this.mouseWorld.clone());
        } else if (this.interactionMode === 'obstacle') {
            this.tempObstacleStart = this.mouseWorld.clone();
        } else if (this.interactionMode === 'flow') {
            this.flowStart = this.mouseWorld.clone();
        }
    }
    
    onMouseMove(e) {
        this.updateMousePosition(e);
        
        if (!this.isDragging) return;
        
        if (this.interactionMode === 'obstacle' && this.tempObstacleStart) {
            this.updateTempObstacle();
        } else if (this.interactionMode === 'flow' && this.flowStart) {
            this.updateTempFlowVector();
        } else if (this.interactionMode === 'emitter') {
            this.createEmitter(this.mouseWorld.clone());
        }
    }
    
    onMouseUp(e) {
        if (e.button !== 0) return;
        
        if (this.interactionMode === 'obstacle' && this.tempObstacleStart) {
            this.createObstacle(this.tempObstacleStart, this.mouseWorld.clone());
            this.tempObstacleStart = null;
        } else if (this.interactionMode === 'flow' && this.flowStart) {
            this.createFlowVector(this.flowStart, this.mouseWorld.clone());
            this.flowStart = null;
        }
        
        this.isDragging = false;
        this.removeTempObjects();
    }
    
    updateMousePosition(e) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObject(this.interactionPlane);
        
        if (intersects.length > 0) {
            this.mouseWorld.copy(intersects[0].point);
        }
    }
    
    createEmitter(position) {
        const geometry = new THREE.SphereGeometry(1, 16, 16);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0x00ff00, 
            transparent: true, 
            opacity: 0.5 
        });
        const emitter = new THREE.Mesh(geometry, material);
        emitter.position.copy(position);
        emitter.userData = { type: 'emitter', position: position.clone() };
        
        this.scene.add(emitter);
        this.emitters.push(emitter);
        
        this.activateParticles(position, 50);
    }
    
    createObstacle(start, end) {
        const center = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
        const size = new THREE.Vector3(
            Math.abs(end.x - start.x) + 2,
            3,
            Math.abs(end.z - start.z) + 2
        );
        
        const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0xff4444, 
            transparent: true, 
            opacity: 0.4 
        });
        const obstacle = new THREE.Mesh(geometry, material);
        obstacle.position.copy(center);
        obstacle.userData = { type: 'obstacle', bounds: { center, size } };
        
        const edges = new THREE.EdgesGeometry(geometry);
        const edgeMaterial = new THREE.LineBasicMaterial({ color: 0xff4444 });
        const wireframe = new THREE.LineSegments(edges, edgeMaterial);
        obstacle.add(wireframe);
        
        this.scene.add(obstacle);
        this.obstacles.push(obstacle);
    }
    
    createFlowVector(start, end) {
        const direction = new THREE.Vector3().subVectors(end, start).normalize();
        const length = start.distanceTo(end);
        
        const arrowHelper = new THREE.ArrowHelper(
            direction,
            start,
            Math.max(length, 3),
            0xffff00,
            1,
            0.5
        );
        arrowHelper.userData = { 
            type: 'flow', 
            direction: direction,
            position: start.clone(),
            strength: Math.min(length, 10)
        };
        
        this.scene.add(arrowHelper);
        this.flowVectors.push(arrowHelper);
    }
    
    updateTempObstacle() {
        this.removeTempObjects();
        
        const center = new THREE.Vector3().addVectors(this.tempObstacleStart, this.mouseWorld).multiplyScalar(0.5);
        const size = new THREE.Vector3(
            Math.abs(this.mouseWorld.x - this.tempObstacleStart.x) + 2,
            3,
            Math.abs(this.mouseWorld.z - this.tempObstacleStart.z) + 2
        );
        
        const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0xff8888, 
            transparent: true, 
            opacity: 0.3 
        });
        this.tempObstacle = new THREE.Mesh(geometry, material);
        this.tempObstacle.position.copy(center);
        this.scene.add(this.tempObstacle);
    }
    
    updateTempFlowVector() {
        this.removeTempObjects();
        
        const direction = new THREE.Vector3().subVectors(this.mouseWorld, this.flowStart).normalize();
        const length = this.flowStart.distanceTo(this.mouseWorld);
        
        this.tempFlow = new THREE.ArrowHelper(
            direction,
            this.flowStart,
            Math.max(length, 3),
            0xffff88,
            1,
            0.5
        );
        this.scene.add(this.tempFlow);
    }
    
    removeTempObjects() {
        if (this.tempObstacle) {
            this.scene.remove(this.tempObstacle);
            this.tempObstacle.geometry.dispose();
            this.tempObstacle.material.dispose();
            this.tempObstacle = null;
        }
        if (this.tempFlow) {
            this.scene.remove(this.tempFlow);
            this.tempFlow = null;
        }
    }
    
    clearInteractions() {
        this.emitters.forEach(e => {
            this.scene.remove(e);
            e.geometry.dispose();
            e.material.dispose();
        });
        this.emitters = [];
        
        this.obstacles.forEach(o => {
            this.scene.remove(o);
            o.geometry.dispose();
            o.material.dispose();
        });
        this.obstacles = [];
        
        this.flowVectors.forEach(f => {
            this.scene.remove(f);
        });
        this.flowVectors = [];
    }
    
    activateParticles(center, count) {
        const inactive = this.particles.filter(p => !p.active || p.life < 0.1);
        const toActivate = inactive.slice(0, count);
        
        toActivate.forEach(p => {
            p.position.copy(center).add(new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2
            ));
            p.velocity.set(
                (Math.random() - 0.5) * 2,
                Math.random() * 2,
                (Math.random() - 0.5) * 2
            );
            p.life = 1;
            p.active = true;
        });
    }
    
    updateParticles(deltaTime) {
        if (this.isPaused) return;
        
        const positions = this.particleSystem.geometry.attributes.position.array;
        const colors = this.particleSystem.geometry.attributes.color.array;
        const dt = Math.min(deltaTime, 0.05);
        
        this.emitters.forEach(emitter => {
            this.activateParticles(emitter.userData.position, 2);
        });
        
        for (let i = 0; i < this.particles.length; i++) {
            const particle = this.particles[i];
            if (!particle || !particle.active) continue;
            
            this.applyFlowVectors(particle);
            this.checkObstacleCollision(particle);
            
            switch (this.updateType) {
                case 'water':
                    this.updateWaterParticle(particle, dt);
                    break;
                case 'viscous':
                    this.updateViscousParticle(particle, dt);
                    break;
                case 'magma':
                    this.updateMagmaParticle(particle, dt);
                    break;
                case 'nebula':
                    this.updateNebulaParticle(particle, dt);
                    break;
                case 'fireworks':
                    this.updateFireworksParticle(particle, dt);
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
                default:
                    this.updateWaterParticle(particle, dt);
            }
            
            positions[i * 3] = particle.position.x;
            positions[i * 3 + 1] = particle.position.y;
            positions[i * 3 + 2] = particle.position.z;
            
            const color = this.colorScheme ? this.colorScheme(particle.position.y / 25) : new THREE.Color().setHSL(0.55, 0.8, 0.5);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.geometry.attributes.color.needsUpdate = true;
    }
    
    applyFlowVectors(particle) {
        this.flowVectors.forEach(flow => {
            const dist = particle.position.distanceTo(flow.userData.position);
            if (dist < 10) {
                const influence = (10 - dist) / 10 * flow.userData.strength * 0.1;
                particle.velocity.add(flow.userData.direction.clone().multiplyScalar(influence));
            }
        });
    }
    
    checkObstacleCollision(particle) {
        this.obstacles.forEach(obstacle => {
            const bounds = obstacle.userData.bounds;
            const halfSize = bounds.size.clone().multiplyScalar(0.5);
            
            if (Math.abs(particle.position.x - bounds.center.x) < halfSize.x &&
                Math.abs(particle.position.y - bounds.center.y) < halfSize.y &&
                Math.abs(particle.position.z - bounds.center.z) < halfSize.z) {
                
                const normal = new THREE.Vector3()
                    .subVectors(particle.position, bounds.center)
                    .normalize();
                
                particle.velocity.reflect(normal).multiplyScalar(0.5);
                particle.position.add(normal.multiplyScalar(0.5));
            }
        });
    }
    
    updateWaterParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 10;
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.multiplyScalar(1 - this.viscosity * dt);
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        this.enforceBoundaries(particle, 0.5);
    }
    
    updateViscousParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 5;
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 0.5;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 0.5;
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 2);
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 8));
        this.enforceBoundaries(particle, 0.3);
    }
    
    updateMagmaParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 8;
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 2;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 2;
        particle.velocity.multiplyScalar(1 - this.viscosity * dt);
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        this.enforceBoundaries(particle, 0.4);
    }
    
    updateNebulaParticle(particle, dt) {
        const centerDist = particle.position.length();
        if (centerDist > 0.1) {
            const attraction = particle.position.clone().normalize().multiplyScalar(-this.gravity * dt);
            particle.velocity.add(attraction);
        }
        
        const perpendicular = new THREE.Vector3(-particle.position.z, 0, particle.position.x).normalize();
        particle.velocity.add(perpendicular.multiplyScalar(this.turbulence * dt * 0.5));
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.y += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.multiplyScalar(1 - this.viscosity * dt);
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 5));
    }
    
    updateFireworksParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 5;
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.5);
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 15));
        
        particle.life -= dt * 0.3;
        if (particle.life <= 0) {
            particle.position.set(
                (Math.random() - 0.5) * 10,
                -14,
                (Math.random() - 0.5) * 10
            );
            particle.velocity.set(
                (Math.random() - 0.5) * 5,
                Math.random() * 8 + 5,
                (Math.random() - 0.5) * 5
            );
            particle.life = 1;
        }
    }
    
    updateSmokeParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 5;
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
        this.enforceBoundaries(particle, 0.3);
    }
    
    updateFireParticle(particle, dt) {
        particle.velocity.y -= this.gravity * dt * 8;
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
        this.enforceBoundaries(particle, 0.2);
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
    
    enforceBoundaries(particle, bounce) {
        if (particle.position.y < -14) {
            particle.position.y = -14;
            particle.velocity.y *= -bounce;
        }
        
        if (Math.abs(particle.position.x) > 24) {
            particle.position.x = Math.sign(particle.position.x) * 24;
            particle.velocity.x *= -bounce;
        }
        
        if (Math.abs(particle.position.z) > 24) {
            particle.position.z = Math.sign(particle.position.z) * 24;
            particle.velocity.z *= -bounce;
        }
    }
    
    setupEventListeners() {
        document.getElementById('fluidPreset').addEventListener('change', (e) => {
            this.applyPreset(e.target.value);
        });
        
        document.getElementById('interactionMode').addEventListener('change', (e) => {
            this.interactionMode = e.target.value;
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
        
        document.getElementById('clearInteractionsBtn').addEventListener('click', () => {
            this.clearInteractions();
        });
        
        document.getElementById('pauseBtn').addEventListener('click', (e) => {
            this.isPaused = !this.isPaused;
            e.target.classList.toggle('active');
        });
    }
    
    updateInfo() {
        document.getElementById('particleInfo').textContent = `粒子: ${this.particleCount} | 发射源: ${this.emitters.length} | 障碍物: ${this.obstacles.length} | 流向: ${this.flowVectors.length}`;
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
        this.updateInfo();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new FluidSimulator();
