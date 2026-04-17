import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// 流体预设配置
const FLUID_PRESETS = {
    water: {
        name: '水流',
        particleCount: 8000,
        gravity: 0.5,
        viscosity: 0.3,
        turbulence: 0.4,
        particleSize: 0.3,
        emissionRate: 100,
        colorStart: new THREE.Color(0x00aaff),
        colorEnd: new THREE.Color(0x0044aa),
        blending: THREE.NormalBlending,
        opacity: 0.8,
        physics: 'liquid'
    },
    smoke: {
        name: '烟雾',
        particleCount: 6000,
        gravity: -0.1,
        viscosity: 0.1,
        turbulence: 0.6,
        particleSize: 0.8,
        emissionRate: 80,
        colorStart: new THREE.Color(0x888888),
        colorEnd: new THREE.Color(0x333333),
        blending: THREE.NormalBlending,
        opacity: 0.4,
        physics: 'gas'
    },
    fire: {
        name: '火焰',
        particleCount: 5000,
        gravity: -0.3,
        viscosity: 0.05,
        turbulence: 0.8,
        particleSize: 0.6,
        emissionRate: 120,
        colorStart: new THREE.Color(0xff4400),
        colorEnd: new THREE.Color(0xffaa00),
        blending: THREE.AdditiveBlending,
        opacity: 0.9,
        physics: 'fire'
    },
    galaxy: {
        name: '星系',
        particleCount: 15000,
        gravity: 0.8,
        viscosity: 0.0,
        turbulence: 0.2,
        particleSize: 0.25,
        emissionRate: 0,
        colorStart: new THREE.Color(0xff00ff),
        colorEnd: new THREE.Color(0x00ffff),
        blending: THREE.AdditiveBlending,
        opacity: 0.7,
        physics: 'orbit'
    },
    honey: {
        name: '蜂蜜',
        particleCount: 4000,
        gravity: 0.3,
        viscosity: 0.9,
        turbulence: 0.1,
        particleSize: 0.5,
        emissionRate: 60,
        colorStart: new THREE.Color(0xffaa00),
        colorEnd: new THREE.Color(0xff6600),
        blending: THREE.NormalBlending,
        opacity: 0.95,
        physics: 'viscous'
    },
    lava: {
        name: '岩浆',
        particleCount: 5000,
        gravity: 0.6,
        viscosity: 0.7,
        turbulence: 0.3,
        particleSize: 0.45,
        emissionRate: 90,
        colorStart: new THREE.Color(0xff2200),
        colorEnd: new THREE.Color(0xff8800),
        blending: THREE.AdditiveBlending,
        opacity: 0.85,
        physics: 'viscous'
    },
    nebula: {
        name: '星云',
        particleCount: 12000,
        gravity: 0.0,
        viscosity: 0.0,
        turbulence: 1.2,
        particleSize: 1.0,
        emissionRate: 50,
        colorStart: new THREE.Color(0x6600ff),
        colorEnd: new THREE.Color(0xff00aa),
        blending: THREE.AdditiveBlending,
        opacity: 0.5,
        physics: 'nebula'
    },
    fireworks: {
        name: '烟花',
        particleCount: 8000,
        gravity: 0.4,
        viscosity: 0.02,
        turbulence: 0.5,
        particleSize: 0.4,
        emissionRate: 200,
        colorStart: new THREE.Color(0xffff00),
        colorEnd: new THREE.Color(0xff0000),
        blending: THREE.AdditiveBlending,
        opacity: 1.0,
        physics: 'explosive'
    }
};

class FluidSimulator {
    constructor() {
        this.container = document.getElementById('container');
        this.particles = [];
        this.activeParticles = 0;
        this.maxParticles = 50000;
        
        // 当前预设
        this.currentPreset = 'water';
        this.presetConfig = FLUID_PRESETS.water;
        
        // 参数
        this.particleCount = 8000;
        this.gravity = 0.5;
        this.viscosity = 0.3;
        this.turbulence = 0.4;
        this.particleSize = 0.3;
        this.emissionRate = 100;
        
        this.isPaused = false;
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        
        // 鼠标交互
        this.mouse = new THREE.Vector2();
        this.mouseWorld = new THREE.Vector3();
        this.raycaster = new THREE.Raycaster();
        this.isDragging = false;
        this.dragStart = new THREE.Vector3();
        this.dragCurrent = new THREE.Vector3();
        
        // 交互模式
        this.interactionMode = 'view';
        
        // 发射源和障碍物
        this.emitters = [];
        this.obstacles = [];
        this.flowFields = [];
        this.tempEmitter = null;
        this.tempObstacle = null;
        this.tempFlowField = null;
        
        // 粒子池
        this.particlePool = [];
        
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
        this.camera.position.set(0, 30, 60);
        
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x050510);
        this.container.appendChild(this.renderer.domElement);
        
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        
        // 环境光
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambientLight);
        
        // 主光源
        const pointLight = new THREE.PointLight(0xffffff, 1, 100);
        pointLight.position.set(0, 30, 0);
        this.scene.add(pointLight);
        
        // 辅助光源
        const pointLight2 = new THREE.PointLight(0x00bcd4, 0.5, 100);
        pointLight2.position.set(-20, 10, -20);
        this.scene.add(pointLight2);
        
        this.createContainer();
        this.createGrid();
        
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
        
        // 创建不可见的碰撞平面
        const planeGeometry = new THREE.PlaneGeometry(50, 50);
        const planeMaterial = new THREE.MeshBasicMaterial({ 
            visible: false,
            side: THREE.DoubleSide
        });
        this.groundPlane = new THREE.Mesh(planeGeometry, planeMaterial);
        this.groundPlane.rotation.x = -Math.PI / 2;
        this.groundPlane.position.y = -15;
        this.scene.add(this.groundPlane);
    }
    
    createGrid() {
        const gridHelper = new THREE.GridHelper(50, 20, 0x00bcd4, 0x003344);
        gridHelper.position.y = -15;
        gridHelper.material.transparent = true;
        gridHelper.material.opacity = 0.2;
        this.scene.add(gridHelper);
    }
    
    createParticles() {
        if (this.particleSystem) {
            this.scene.remove(this.particleSystem);
            this.particleSystem.geometry.dispose();
            this.particleSystem.material.dispose();
        }
        
        this.particles = [];
        this.particlePool = [];
        const positions = new Float32Array(this.maxParticles * 3);
        const colors = new Float32Array(this.maxParticles * 3);
        const sizes = new Float32Array(this.maxParticles);
        const opacities = new Float32Array(this.maxParticles);
        
        for (let i = 0; i < this.maxParticles; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = -1000;
            positions[i * 3 + 2] = 0;
            
            colors[i * 3] = 0;
            colors[i * 3 + 1] = 0;
            colors[i * 3 + 2] = 0;
            
            sizes[i] = this.particleSize;
            opacities[i] = 0;
            
            this.particlePool.push({
                index: i,
                active: false,
                position: new THREE.Vector3(0, -1000, 0),
                velocity: new THREE.Vector3(0, 0, 0),
                life: 0,
                maxLife: 5 + Math.random() * 5,
                age: 0
            });
        }
        
        // 初始化一部分粒子
        const initialCount = Math.min(this.particleCount, this.maxParticles);
        for (let i = 0; i < initialCount; i++) {
            const particle = this.particlePool[i];
            particle.active = true;
            particle.life = 1;
            particle.age = 0;
            
            const x = (Math.random() - 0.5) * 40;
            const y = Math.random() * 20 + 5;
            const z = (Math.random() - 0.5) * 40;
            
            particle.position.set(x, y, z);
            particle.velocity.set(
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5
            );
            
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            
            const color = this.getParticleColor(y / 25, 1);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
            
            sizes[i] = this.particleSize;
            opacities[i] = this.presetConfig.opacity;
        }
        
        this.activeParticles = initialCount;
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));
        
        const material = new THREE.PointsMaterial({
            size: this.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: this.presetConfig.opacity,
            blending: this.presetConfig.blending,
            depthWrite: false,
            sizeAttenuation: true
        });
        
        this.particleSystem = new THREE.Points(geometry, material);
        this.scene.add(this.particleSystem);
        
        this.updateInfo();
    }
    
    spawnParticle(x, y, z, velocity = null) {
        // 查找未使用的粒子
        let particle = null;
        for (let i = 0; i < this.maxParticles; i++) {
            if (!this.particlePool[i].active) {
                particle = this.particlePool[i];
                break;
            }
        }
        
        if (!particle) return false;
        
        particle.active = true;
        particle.life = 1;
        particle.age = 0;
        particle.maxLife = 3 + Math.random() * 4;
        particle.position.set(x, y, z);
        
        if (velocity) {
            particle.velocity.copy(velocity);
        } else {
            particle.velocity.set(
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5
            );
        }
        
        this.activeParticles++;
        return true;
    }
    
    getParticleColor(t, life = 1) {
        const color = this.presetConfig.colorStart.clone().lerp(
            this.presetConfig.colorEnd, 
            Math.max(0, Math.min(1, t))
        );
        
        // 根据生命值调整亮度
        const brightness = 0.5 + life * 0.5;
        color.multiplyScalar(brightness);
        
        return color;
    }
    
    updateParticles(deltaTime) {
        if (this.isPaused) return;
        
        const positions = this.particleSystem.geometry.attributes.position.array;
        const colors = this.particleSystem.geometry.attributes.color.array;
        const sizes = this.particleSystem.geometry.attributes.size.array;
        const opacities = this.particleSystem.geometry.attributes.opacity.array;
        const dt = Math.min(deltaTime, 0.05);
        
        // 从发射源生成新粒子
        this.emitFromSources(dt);
        
        this.activeParticles = 0;
        
        for (let i = 0; i < this.maxParticles; i++) {
            const particle = this.particlePool[i];
            
            if (!particle.active) {
                positions[i * 3 + 1] = -1000;
                opacities[i] = 0;
                continue;
            }
            
            this.activeParticles++;
            
            // 更新物理
            switch (this.presetConfig.physics) {
                case 'liquid':
                case 'viscous':
                    this.updateLiquidParticle(particle, dt);
                    break;
                case 'gas':
                    this.updateGasParticle(particle, dt);
                    break;
                case 'fire':
                    this.updateFireParticle(particle, dt);
                    break;
                case 'orbit':
                    this.updateOrbitParticle(particle, dt);
                    break;
                case 'nebula':
                    this.updateNebulaParticle(particle, dt);
                    break;
                case 'explosive':
                    this.updateExplosiveParticle(particle, dt);
                    break;
                default:
                    this.updateLiquidParticle(particle, dt);
            }
            
            // 应用流向场
            this.applyFlowField(particle, dt);
            
            // 检测障碍物碰撞
            this.checkObstacleCollision(particle);
            
            // 更新生命值
            particle.age += dt;
            particle.life = Math.max(0, 1 - particle.age / particle.maxLife);
            
            // 粒子死亡
            if (particle.life <= 0) {
                particle.active = false;
                continue;
            }
            
            // 边界检测
            this.checkBoundaries(particle);
            
            // 更新渲染数据
            positions[i * 3] = particle.position.x;
            positions[i * 3 + 1] = particle.position.y;
            positions[i * 3 + 2] = particle.position.z;
            
            const t = (particle.position.y + 15) / 30;
            const color = this.getParticleColor(t, particle.life);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
            
            sizes[i] = this.particleSize * (0.5 + particle.life * 0.5);
            opacities[i] = this.presetConfig.opacity * particle.life;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.geometry.attributes.color.needsUpdate = true;
        this.particleSystem.geometry.attributes.size.needsUpdate = true;
        this.particleSystem.geometry.attributes.opacity.needsUpdate = true;
    }
    
    updateLiquidParticle(particle, dt) {
        // 重力
        particle.velocity.y -= this.gravity * dt * 10;
        
        // 湍流
        const turbStrength = this.turbulence * (1 - this.viscosity);
        particle.velocity.x += (Math.random() - 0.5) * turbStrength * dt;
        particle.velocity.z += (Math.random() - 0.5) * turbStrength * dt;
        
        // 粘度阻尼
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.5);
        
        // 更新位置
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        
        // 地面碰撞
        if (particle.position.y < -14) {
            particle.position.y = -14;
            particle.velocity.y *= -0.3;
            particle.velocity.x *= 0.8;
            particle.velocity.z *= 0.8;
        }
    }
    
    updateGasParticle(particle, dt) {
        // 上升力
        particle.velocity.y += Math.abs(this.gravity) * dt * 5;
        
        // 强湍流
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 3;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 3;
        
        // 低阻尼
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.2);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        
        // 顶部重置
        if (particle.position.y > 14) {
            particle.life = 0;
        }
    }
    
    updateFireParticle(particle, dt) {
        // 上升力
        particle.velocity.y += Math.abs(this.gravity) * dt * 8;
        
        // 强湍流
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt * 4;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt * 4;
        
        // 极低阻尼
        particle.velocity.multiplyScalar(1 - this.viscosity * dt * 0.1);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
        
        // 快速衰减
        particle.age += dt * 0.5;
    }
    
    updateOrbitParticle(particle, dt) {
        const time = this.clock.getElapsedTime();
        const dist = Math.sqrt(particle.position.x ** 2 + particle.position.z ** 2);
        const angle = Math.atan2(particle.position.z, particle.position.x);
        
        // 轨道速度
        const orbitSpeed = (1 / (dist + 1)) * this.gravity * 2;
        const newAngle = angle + orbitSpeed * dt;
        
        particle.position.x = dist * Math.cos(newAngle);
        particle.position.z = dist * Math.sin(newAngle);
        
        // 垂直漂移
        particle.velocity.y += (Math.random() - 0.5) * this.turbulence * dt;
        particle.position.y += particle.velocity.y * dt;
        
        // 垂直边界
        if (Math.abs(particle.position.y) > 12) {
            particle.velocity.y *= -0.5;
        }
        
        // 轻微扰动
        particle.position.x += (Math.random() - 0.5) * this.turbulence * dt * 0.5;
        particle.position.z += (Math.random() - 0.5) * this.turbulence * dt * 0.5;
    }
    
    updateNebulaParticle(particle, dt) {
        const time = this.clock.getElapsedTime();
        
        // 噪声运动
        const noiseX = Math.sin(time * 0.5 + particle.position.y * 0.1) * this.turbulence;
        const noiseY = Math.cos(time * 0.3 + particle.position.x * 0.1) * this.turbulence;
        const noiseZ = Math.sin(time * 0.4 + particle.position.z * 0.1) * this.turbulence;
        
        particle.velocity.x += noiseX * dt;
        particle.velocity.y += noiseY * dt;
        particle.velocity.z += noiseZ * dt;
        
        // 向中心吸引
        const dist = particle.position.length();
        if (dist > 0) {
            const attraction = -0.1 * dt;
            particle.velocity.x += particle.position.x / dist * attraction;
            particle.velocity.y += particle.position.y / dist * attraction;
            particle.velocity.z += particle.position.z / dist * attraction;
        }
        
        // 阻尼
        particle.velocity.multiplyScalar(0.98);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 5));
    }
    
    updateExplosiveParticle(particle, dt) {
        // 重力
        particle.velocity.y -= this.gravity * dt * 10;
        
        // 爆炸扩散
        if (particle.age < 0.5) {
            const expansion = (0.5 - particle.age) * 2;
            particle.velocity.multiplyScalar(1 + expansion * dt);
        }
        
        // 湍流
        particle.velocity.x += (Math.random() - 0.5) * this.turbulence * dt;
        particle.velocity.z += (Math.random() - 0.5) * this.turbulence * dt;
        
        // 低阻尼
        particle.velocity.multiplyScalar(1 - this.viscosity * dt);
        
        particle.position.add(particle.velocity.clone().multiplyScalar(dt * 10));
    }
    
    applyFlowField(particle, dt) {
        for (const field of this.flowFields) {
            const dx = particle.position.x - field.position.x;
            const dy = particle.position.y - field.position.y;
            const dz = particle.position.z - field.position.z;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            
            if (dist < field.radius) {
                const strength = (1 - dist / field.radius) * field.strength;
                particle.velocity.x += field.direction.x * strength * dt;
                particle.velocity.y += field.direction.y * strength * dt;
                particle.velocity.z += field.direction.z * strength * dt;
            }
        }
    }
    
    checkObstacleCollision(particle) {
        for (const obstacle of this.obstacles) {
            const dx = particle.position.x - obstacle.position.x;
            const dy = particle.position.y - obstacle.position.y;
            const dz = particle.position.z - obstacle.position.z;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            
            if (dist < obstacle.radius) {
                // 反弹
                const normal = new THREE.Vector3(dx, dy, dz).normalize();
                const reflection = particle.velocity.clone().reflect(normal);
                particle.velocity.copy(reflection).multiplyScalar(0.7);
                
                // 推出障碍物
                const pushDist = obstacle.radius - dist + 0.1;
                particle.position.add(normal.multiplyScalar(pushDist));
            }
        }
    }
    
    checkBoundaries(particle) {
        // X边界
        if (Math.abs(particle.position.x) > 24) {
            particle.position.x = Math.sign(particle.position.x) * 24;
            particle.velocity.x *= -0.5;
        }
        
        // Z边界
        if (Math.abs(particle.position.z) > 24) {
            particle.position.z = Math.sign(particle.position.z) * 24;
            particle.velocity.z *= -0.5;
        }
        
        // Y边界
        if (particle.position.y > 14) {
            particle.position.y = 14;
            particle.velocity.y *= -0.5;
        }
    }
    
    emitFromSources(dt) {
        if (this.emissionRate <= 0) return;
        
        const particlesPerFrame = Math.floor(this.emissionRate * dt);
        
        for (const emitter of this.emitters) {
            for (let i = 0; i < particlesPerFrame; i++) {
                const offset = new THREE.Vector3(
                    (Math.random() - 0.5) * emitter.radius,
                    (Math.random() - 0.5) * emitter.radius,
                    (Math.random() - 0.5) * emitter.radius
                );
                
                const position = emitter.position.clone().add(offset);
                const velocity = emitter.direction.clone().multiplyScalar(emitter.strength);
                velocity.x += (Math.random() - 0.5) * 0.3;
                velocity.y += (Math.random() - 0.5) * 0.3;
                velocity.z += (Math.random() - 0.5) * 0.3;
                
                this.spawnParticle(position.x, position.y, position.z, velocity);
            }
        }
    }
    
    // 鼠标交互功能
    setupEventListeners() {
        // 预设选择
        document.getElementById('presetSelect').addEventListener('change', (e) => {
            this.applyPreset(e.target.value);
        });
        
        // 交互模式
        document.getElementById('interactionMode').addEventListener('change', (e) => {
            this.setInteractionMode(e.target.value);
        });
        
        // 参数控制
        this.setupRangeControl('particleCount', 'particleCountValue', (v) => {
            this.particleCount = parseInt(v);
        });
        
        this.setupRangeControl('gravity', 'gravityValue', (v) => {
            this.gravity = parseFloat(v);
        });
        
        this.setupRangeControl('viscosity', 'viscosityValue', (v) => {
            this.viscosity = parseFloat(v);
        });
        
        this.setupRangeControl('turbulence', 'turbulenceValue', (v) => {
            this.turbulence = parseFloat(v);
        });
        
        this.setupRangeControl('particleSize', 'particleSizeValue', (v) => {
            this.particleSize = parseFloat(v);
            if (this.particleSystem) {
                this.particleSystem.material.size = this.particleSize;
            }
        });
        
        this.setupRangeControl('emissionRate', 'emissionRateValue', (v) => {
            this.emissionRate = parseInt(v);
        });
        
        // 按钮
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.resetSimulation();
        });
        
        document.getElementById('pauseBtn').addEventListener('click', (e) => {
            this.isPaused = !this.isPaused;
            e.target.classList.toggle('active');
        });
        
        document.getElementById('clearEmittersBtn').addEventListener('click', () => {
            this.clearEmitters();
        });
        
        document.getElementById('clearObstaclesBtn').addEventListener('click', () => {
            this.clearObstacles();
        });
        
        // 鼠标事件
        const canvas = this.renderer.domElement;
        
        canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    
    setupRangeControl(id, valueId, callback) {
        const element = document.getElementById(id);
        const valueElement = document.getElementById(valueId);
        
        element.addEventListener('input', (e) => {
            const value = e.target.value;
            valueElement.textContent = value;
            callback(value);
        });
    }
    
    applyPreset(presetKey) {
        const preset = FLUID_PRESETS[presetKey];
        if (!preset) return;
        
        this.currentPreset = presetKey;
        this.presetConfig = preset;
        
        // 更新参数
        this.particleCount = preset.particleCount;
        this.gravity = preset.gravity;
        this.viscosity = preset.viscosity;
        this.turbulence = preset.turbulence;
        this.particleSize = preset.particleSize;
        this.emissionRate = preset.emissionRate;
        
        // 更新UI
        document.getElementById('particleCount').value = preset.particleCount;
        document.getElementById('particleCountValue').textContent = preset.particleCount;
        document.getElementById('gravity').value = preset.gravity;
        document.getElementById('gravityValue').textContent = preset.gravity;
        document.getElementById('viscosity').value = preset.viscosity;
        document.getElementById('viscosityValue').textContent = preset.viscosity;
        document.getElementById('turbulence').value = preset.turbulence;
        document.getElementById('turbulenceValue').textContent = preset.turbulence;
        document.getElementById('particleSize').value = preset.particleSize;
        document.getElementById('particleSizeValue').textContent = preset.particleSize;
        document.getElementById('emissionRate').value = preset.emissionRate;
        document.getElementById('emissionRateValue').textContent = preset.emissionRate;
        
        // 重新创建粒子
        this.createParticles();
    }
    
    setInteractionMode(mode) {
        this.interactionMode = mode;
        
        const modeNames = {
            view: '视角控制',
            emitter: '创建发射源',
            obstacle: '设置障碍物',
            flow: '调整流向',
            delete: '删除对象'
        };
        
        document.getElementById('modeInfo').textContent = `模式: ${modeNames[mode]}`;
        
        // 更新控制器
        if (mode === 'view') {
            this.controls.enabled = true;
            this.container.style.cursor = 'default';
        } else {
            this.controls.enabled = false;
            this.container.style.cursor = 'crosshair';
        }
    }
    
    getMouseWorldPosition(e) {
        this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        // 与地面平面相交
        const intersects = this.raycaster.intersectObject(this.groundPlane);
        
        if (intersects.length > 0) {
            return intersects[0].point;
        }
        
        // 与容器相交
        const containerIntersects = this.raycaster.intersectObject(this.containerBox);
        if (containerIntersects.length > 0) {
            return containerIntersects[0].point;
        }
        
        return null;
    }
    
    onMouseDown(e) {
        if (this.interactionMode === 'view') return;
        if (e.button !== 0) return; // 只响应左键
        
        const worldPos = this.getMouseWorldPosition(e);
        if (!worldPos) return;
        
        this.isDragging = true;
        this.dragStart.copy(worldPos);
        this.dragCurrent.copy(worldPos);
        
        switch (this.interactionMode) {
            case 'emitter':
                this.createTempEmitter(worldPos);
                break;
            case 'obstacle':
                this.createTempObstacle(worldPos);
                break;
            case 'flow':
                this.createTempFlowField(worldPos);
                break;
            case 'delete':
                this.deleteAtPosition(worldPos);
                break;
        }
    }
    
    onMouseMove(e) {
        const worldPos = this.getMouseWorldPosition(e);
        if (!worldPos) return;
        
        this.mouseWorld.copy(worldPos);
        
        if (!this.isDragging) return;
        
        this.dragCurrent.copy(worldPos);
        
        switch (this.interactionMode) {
            case 'emitter':
                this.updateTempEmitter();
                break;
            case 'obstacle':
                this.updateTempObstacle();
                break;
            case 'flow':
                this.updateTempFlowField();
                break;
        }
    }
    
    onMouseUp(e) {
        if (!this.isDragging) return;
        
        this.isDragging = false;
        
        switch (this.interactionMode) {
            case 'emitter':
                this.finalizeEmitter();
                break;
            case 'obstacle':
                this.finalizeObstacle();
                break;
            case 'flow':
                this.finalizeFlowField();
                break;
        }
    }
    
    // 发射源创建
    createTempEmitter(position) {
        const geometry = new THREE.SphereGeometry(1, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            transparent: true,
            opacity: 0.5,
            wireframe: true
        });
        
        this.tempEmitter = new THREE.Mesh(geometry, material);
        this.tempEmitter.position.copy(position);
        this.scene.add(this.tempEmitter);
        
        // 方向指示器
        const arrowGeometry = new THREE.ConeGeometry(0.5, 2, 8);
        const arrowMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
        this.tempEmitterArrow = new THREE.Mesh(arrowGeometry, arrowMaterial);
        this.tempEmitterArrow.position.copy(position);
        this.tempEmitterArrow.position.y += 2;
        this.tempEmitterArrow.rotation.x = Math.PI;
        this.scene.add(this.tempEmitterArrow);
    }
    
    updateTempEmitter() {
        if (!this.tempEmitter) return;
        
        // 计算拖拽方向和距离
        const direction = new THREE.Vector3().subVectors(this.dragCurrent, this.dragStart);
        const distance = direction.length();
        
        // 更新发射源大小
        const radius = Math.max(1, distance * 0.5);
        this.tempEmitter.scale.set(radius, radius, radius);
        
        // 更新方向箭头
        if (distance > 0.5) {
            direction.normalize();
            this.tempEmitterArrow.lookAt(this.dragCurrent);
            this.tempEmitterArrow.rotateX(-Math.PI / 2);
        }
    }
    
    finalizeEmitter() {
        if (!this.tempEmitter) return;
        
        const direction = new THREE.Vector3().subVectors(this.dragCurrent, this.dragStart);
        const distance = direction.length();
        
        const emitter = {
            position: this.tempEmitter.position.clone(),
            radius: this.tempEmitter.scale.x,
            direction: distance > 0.5 ? direction.normalize() : new THREE.Vector3(0, 1, 0),
            strength: Math.min(2, distance * 0.1),
            mesh: this.tempEmitter,
            arrow: this.tempEmitterArrow
        };
        
        // 更新材质为实线
        emitter.mesh.material = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            transparent: true,
            opacity: 0.3,
            wireframe: true
        });
        
        this.emitters.push(emitter);
        this.tempEmitter = null;
        this.tempEmitterArrow = null;
    }
    
    // 障碍物创建
    createTempObstacle(position) {
        const geometry = new THREE.SphereGeometry(1, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0xff0000,
            transparent: true,
            opacity: 0.5,
            wireframe: true
        });
        
        this.tempObstacle = new THREE.Mesh(geometry, material);
        this.tempObstacle.position.copy(position);
        this.scene.add(this.tempObstacle);
    }
    
    updateTempObstacle() {
        if (!this.tempObstacle) return;
        
        const distance = this.dragStart.distanceTo(this.dragCurrent);
        const radius = Math.max(1, distance);
        this.tempObstacle.scale.set(radius, radius, radius);
    }
    
    finalizeObstacle() {
        if (!this.tempObstacle) return;
        
        const obstacle = {
            position: this.tempObstacle.position.clone(),
            radius: this.tempObstacle.scale.x,
            mesh: this.tempObstacle
        };
        
        // 更新材质
        obstacle.mesh.material = new THREE.MeshBasicMaterial({
            color: 0xff0000,
            transparent: true,
            opacity: 0.3,
            wireframe: true
        });
        
        this.obstacles.push(obstacle);
        this.tempObstacle = null;
    }
    
    // 流向场创建
    createTempFlowField(position) {
        const geometry = new THREE.RingGeometry(0.5, 1, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0x0088ff,
            transparent: true,
            opacity: 0.5,
            side: THREE.DoubleSide
        });
        
        this.tempFlowField = new THREE.Mesh(geometry, material);
        this.tempFlowField.position.copy(position);
        this.tempFlowField.rotation.x = -Math.PI / 2;
        this.scene.add(this.tempFlowField);
        
        // 方向箭头
        const arrowGeometry = new THREE.ConeGeometry(0.5, 2, 8);
        const arrowMaterial = new THREE.MeshBasicMaterial({ color: 0x0088ff });
        this.tempFlowArrow = new THREE.Mesh(arrowGeometry, arrowMaterial);
        this.tempFlowArrow.position.copy(position);
        this.tempFlowArrow.position.y += 1;
        this.tempFlowArrow.rotation.x = Math.PI;
        this.scene.add(this.tempFlowArrow);
    }
    
    updateTempFlowField() {
        if (!this.tempFlowField) return;
        
        const direction = new THREE.Vector3().subVectors(this.dragCurrent, this.dragStart);
        const distance = direction.length();
        
        // 更新范围
        const radius = Math.max(2, distance * 0.5);
        this.tempFlowField.scale.set(radius, radius, 1);
        
        // 更新方向
        if (distance > 0.5) {
            direction.normalize();
            this.tempFlowArrow.lookAt(this.dragCurrent);
            this.tempFlowArrow.rotateX(-Math.PI / 2);
        }
    }
    
    finalizeFlowField() {
        if (!this.tempFlowField) return;
        
        const direction = new THREE.Vector3().subVectors(this.dragCurrent, this.dragStart);
        const distance = direction.length();
        
        const flowField = {
            position: this.tempFlowField.position.clone(),
            radius: this.tempFlowField.scale.x * 2,
            direction: distance > 0.5 ? direction.normalize() : new THREE.Vector3(0, 0, 1),
            strength: Math.min(5, distance * 0.2),
            mesh: this.tempFlowField,
            arrow: this.tempFlowArrow
        };
        
        // 更新材质
        flowField.mesh.material = new THREE.MeshBasicMaterial({
            color: 0x0088ff,
            transparent: true,
            opacity: 0.2,
            side: THREE.DoubleSide
        });
        
        this.flowFields.push(flowField);
        this.tempFlowField = null;
        this.tempFlowArrow = null;
    }
    
    // 删除功能
    deleteAtPosition(position) {
        const deleteRadius = 3;
        
        // 删除发射源
        this.emitters = this.emitters.filter(emitter => {
            if (emitter.position.distanceTo(position) < deleteRadius) {
                this.scene.remove(emitter.mesh);
                this.scene.remove(emitter.arrow);
                return false;
            }
            return true;
        });
        
        // 删除障碍物
        this.obstacles = this.obstacles.filter(obstacle => {
            if (obstacle.position.distanceTo(position) < deleteRadius) {
                this.scene.remove(obstacle.mesh);
                return false;
            }
            return true;
        });
        
        // 删除流向场
        this.flowFields = this.flowFields.filter(field => {
            if (field.position.distanceTo(position) < deleteRadius) {
                this.scene.remove(field.mesh);
                this.scene.remove(field.arrow);
                return false;
            }
            return true;
        });
    }
    
    clearEmitters() {
        for (const emitter of this.emitters) {
            this.scene.remove(emitter.mesh);
            this.scene.remove(emitter.arrow);
        }
        this.emitters = [];
    }
    
    clearObstacles() {
        for (const obstacle of this.obstacles) {
            this.scene.remove(obstacle.mesh);
        }
        this.obstacles = [];
        
        for (const field of this.flowFields) {
            this.scene.remove(field.mesh);
            this.scene.remove(field.arrow);
        }
        this.flowFields = [];
    }
    
    resetSimulation() {
        // 清除所有交互对象
        this.clearEmitters();
        this.clearObstacles();
        
        // 重新创建粒子
        this.createParticles();
    }
    
    updateInfo() {
        document.getElementById('particleInfo').textContent = `粒子: ${this.activeParticles}`;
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
