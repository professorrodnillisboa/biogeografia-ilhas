/**
 * Island Biogeography Simulation
 * Ciência Maker
 */

// --- Configuration & State ---
const state = {
    speciesOnIsland: 0,
    maxSpeciesPool: 50,
    islandSize: 80, // radius
    islandDistance: 200, // x-offset from mainland
    simSpeed: 5,
    isPaused: false,
    history: [],
    immHistory: [],
    extHistory: [],
    maxHistory: 100,
    particles: [],
    lastTick: 0
};

// Rates
let immigrationRate = 0;
let extinctionRate = 0;

// Canvas Setup
const canvas = document.getElementById('simCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('container-canvas');
const islandLabel = document.getElementById('label-island');
const speciesBadge = document.getElementById('species-count-badge');

// Controls
const sizeSlider = document.getElementById('island-size');
const distSlider = document.getElementById('island-distance');
const speedSlider = document.getElementById('sim-speed');
const pauseBtn = document.getElementById('btn-pause');
const resetBtn = document.getElementById('btn-reset');

// Chart Setup
const chartCtx = document.getElementById('balanceChart').getContext('2d');
let balanceChart;

function initChart() {
    balanceChart = new Chart(chartCtx, {
        type: 'line',
        data: {
            labels: Array.from({length: state.maxHistory}, (_, i) => i),
            datasets: [
                {
                    label: 'Espécies',
                    data: [],
                    borderColor: '#2563eb',
                    backgroundColor: 'rgba(37, 99, 235, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    yAxisID: 'y'
                },
                {
                    label: 'Taxa de Imigração',
                    data: [],
                    borderColor: '#ec4899',
                    borderDash: [5, 5],
                    tension: 0.4,
                    pointRadius: 0,
                    yAxisID: 'y1'
                },
                {
                    label: 'Taxa de Extinção',
                    data: [],
                    borderColor: '#f59e0b',
                    borderDash: [5, 5],
                    tension: 0.4,
                    pointRadius: 0,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    beginAtZero: true,
                    max: state.maxSpeciesPool + 5,
                    title: { display: true, text: 'Nº Espécies' }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    beginAtZero: true,
                    suggestedMax: 0.2,
                    title: { display: true, text: 'Taxa (probabilidade)' },
                    grid: { drawOnChartArea: false }
                },
                x: { display: false }
            },
            plugins: {
                legend: { 
                    display: true, 
                    position: 'top',
                    labels: { boxWidth: 10, font: { size: 10 } }
                }
            },
            animation: false
        }
    });
}

// --- Logic ---

function resize() {
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
}

window.addEventListener('resize', resize);
resize();

function updateRates() {
    state.islandSize = parseInt(sizeSlider.value);
    state.islandDistance = parseInt(distSlider.value);
    state.simSpeed = parseInt(speedSlider.value);

    // Immigration Rate: Higher if Close, Lower if Full
    // Inverse relationship with distance
    const distFactor = (500 - state.islandDistance) / 500;
    const richnessFactor = (state.maxSpeciesPool - state.speciesOnIsland) / state.maxSpeciesPool;
    immigrationRate = 0.05 * distFactor * richnessFactor * (state.simSpeed / 5);

    // Extinction Rate: Higher if Small, Higher if Crowded
    // Inverse relationship with area
    const areaFactor = 1 / (state.islandSize / 20);
    const densityFactor = state.speciesOnIsland / state.maxSpeciesPool;
    extinctionRate = 0.02 * areaFactor * densityFactor * (state.simSpeed / 5);
}

function spawnImmigrant() {
    const y = Math.random() * canvas.height;
    const mainlandWidth = 40;
    state.particles.push({
        x: mainlandWidth + 10, // starting point
        y: y,
        targetX: mainlandWidth + state.islandDistance,
        targetY: (canvas.height / 2) + (Math.random() - 0.5) * (state.islandSize * 1.2),
        speed: 1 + Math.random() * 2,
        type: 'migrating',
        color: `hsl(${Math.random() * 360}, 70%, 50%)`
    });
}

function handleSpecies() {
    if (state.isPaused) return;

    // Chance to immigrate
    if (Math.random() < immigrationRate) {
        spawnImmigrant();
    }

    // Chance to go extinct
    if (state.speciesOnIsland > 0 && Math.random() < extinctionRate) {
        state.speciesOnIsland--;
    }

    // Update Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        
        if (p.type === 'migrating') {
            const dx = p.targetX - p.x;
            const dy = p.targetY - p.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < 5) {
                p.type = 'on-island';
                state.speciesOnIsland = Math.min(state.maxSpeciesPool, state.speciesOnIsland + 1);
            } else {
                p.x += (dx / dist) * p.speed * (state.simSpeed / 2);
                p.y += (dy / dist) * p.speed * (state.simSpeed / 2);
            }
        }
    }

    // Limit particles on island based on species count
    const islandParticles = state.particles.filter(p => p.type === 'on-island');
    if (islandParticles.length > state.speciesOnIsland) {
        const toRemove = islandParticles.length - Math.floor(state.speciesOnIsland);
        for(let i=0; i<toRemove; i++) {
            const idx = state.particles.findIndex(p => p.type === 'on-island');
            if(idx !== -1) state.particles.splice(idx, 1);
        }
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Mainland (left stripe)
    const mainlandWidth = 40;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--mainland');
    ctx.fillRect(0, 0, mainlandWidth, canvas.height);
    
    // Draw Island
    const islandX = mainlandWidth + state.islandDistance;
    const islandY = canvas.height / 2;
    
    ctx.beginPath();
    ctx.arc(islandX, islandY, state.islandSize, 0, Math.PI * 2);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--island');
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Update Label Position
    islandLabel.style.left = `${islandX - state.islandSize}px`;
    islandLabel.style.top = `${islandY - state.islandSize - 30}px`;
    islandLabel.style.width = `${state.islandSize * 2}px`;
    islandLabel.style.textAlign = 'center';

    // Draw Particles
    state.particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        
        // Glow for island species
        if (p.type === 'on-island') {
            // Keep them moving slightly within the island
            p.x += (Math.random() - 0.5) * 1;
            p.y += (Math.random() - 0.5) * 1;
            
            // Constrain
            const dx = p.x - islandX;
            const dy = p.y - islandY;
            const d = Math.sqrt(dx*dx + dy*dy);
            if (d > state.islandSize - 10) {
                p.x = islandX + (dx/d) * (state.islandSize - 10);
                p.y = islandY + (dy/d) * (state.islandSize - 10);
            }
        }
    });

    requestAnimationFrame(loop);
}

function updateChart() {
    if (state.isPaused) return;

    state.history.push(state.speciesOnIsland);
    state.immHistory.push(immigrationRate * 5); // Scale up for visibility if needed, but we use dual axis now
    state.extHistory.push(extinctionRate * 5);

    if (state.history.length > state.maxHistory) {
        state.history.shift();
        state.immHistory.shift();
        state.extHistory.shift();
    }

    balanceChart.data.datasets[0].data = state.history;
    balanceChart.data.datasets[1].data = state.immHistory;
    balanceChart.data.datasets[2].data = state.extHistory;
    balanceChart.update('none');
    
    speciesBadge.textContent = `Espécies: ${Math.round(state.speciesOnIsland)}`;
}

function loop(timestamp) {
    if (timestamp - state.lastTick > 100) {
        updateRates();
        updateChart();
        state.lastTick = timestamp;
    }
    
    handleSpecies();
    draw();
}

// --- Events ---

pauseBtn.addEventListener('click', () => {
    state.isPaused = !state.isPaused;
    pauseBtn.innerHTML = state.isPaused ? 
        '<i class="fa-solid fa-play"></i> Retomar' : 
        '<i class="fa-solid fa-pause"></i> Pausar';
});

resetBtn.addEventListener('click', () => {
    state.speciesOnIsland = 0;
    state.particles = [];
    state.history = [];
    state.immHistory = [];
    state.extHistory = [];
    balanceChart.data.datasets[0].data = [];
    balanceChart.data.datasets[1].data = [];
    balanceChart.data.datasets[2].data = [];
    balanceChart.update();
});

// Start
initChart();
requestAnimationFrame(loop);
