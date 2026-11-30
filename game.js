"use strict";

const arenaBackground = new Image();
arenaBackground.src = "arena.png";
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext('2d');
const miniMap = document.getElementById("miniMap");
const miniMapCtx = miniMap.getContext("2d");

const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const resumeButton = document.getElementById("resumeButton");
const restartButton = document.getElementById("restartButton");
const pauseRestartButton = document.getElementById("pauseRestartButton");
const mainMenuButton = document.getElementById("mainMenuButton");
const soundButton = document.getElementById("soundButton");
const musicButton = document.getElementById("musicButton");


const menuOverlay = document.getElementById("menuOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");


const healthFill = document.getElementById("healthFill");
const staminaDisplay = document.getElementById("staminaDisplay");
const staminaFill = document.getElementById("staminaFill");
const healthValue = document.getElementById("healthValue");
const knifeCount= document.getElementById("knifeCount");
const survivalTime = document.getElementById("survivalTime");
const killCount = document.getElementById("killCount");
const bestTime = document.getElementById("bestTime");
const gameOverBestTime = document.getElementById("gameOverBestTime");
const finalKills = document.getElementById("finalKills");
const toast = document.getElementById("toast");
const waveCount = document.getElementById("waveCount");
const buffStatus = document.getElementById("buffStatus");
const stylePicker = document.getElementById("stylePicker");
const offlineModeButton = document.getElementById("offlineModeButton");
const multiplayerModeButton = document.getElementById("multiplayerModeButton");
const modeNote = document.getElementById("modeNote");
const playerNameInput = document.getElementById("playerName");
const cloudStatus = document.getElementById("cloudStatus");
const leaderboardList = document.getElementById("leaderboardList");
const bossHealth = document.getElementById("bossHealth");
const bossHealthFill = document.getElementById("bossHealthFill");
const bossHealthValue = document.getElementById("bossHealthValue");
const moveStick = document.getElementById("moveStick");
const moveStickKnob = document.getElementById("moveStickKnob");
const normalAttackButton = document.getElementById("normalAttackButton");
const chargeAttackButton = document.getElementById("chargeAttackButton");
const specialAttackButton = document.getElementById("specialAttackButton");
const touchSprintButton = document.getElementById("touchSprintButton");
const upgradeOverlay = document.getElementById("upgradeOverlay");
const upgradeChoices = document.getElementById("upgradeChoices");
const runLevelLabel = document.getElementById("runLevel");
const runXpFill = document.getElementById("runXpFill");

const KITS = {
    runner: { name: "Runner", color: "#55f1e2", speed: 260, health: 100, blades: 3, pickupRadius: 1 },
    warden: { name: "Warden", color: "#ffc766", speed: 205, health: 140, blades: 3, pickupRadius: 1 },
    scavenger: { name: "Scavenger", color: "#9de05f", speed: 220, health: 90, blades: 5, pickupRadius: 1.45 }
};
const SPRITES = {
    player: new Image(),
    zombie: new Image(),
    robot: new Image(),
    knife: new Image()
};
SPRITES.player.src = "assets/player-survivor.png";
SPRITES.zombie.src = "assets/enemy-zombie.png";
SPRITES.robot.src = "assets/enemy-robot.png";
SPRITES.knife.src = "assets/knife.png";

const SFX_COOLDOWN_MS = { throw: 90, charge: 120, hit: 160, clash: 320, pickup: 130, enemyDown: 180, damage: 350 };
const sfxLastPlayed = Object.create(null);

// idea : will add a drop that will boost knife rotating speed
// idea 2 : will add a feature of shooting knife to enemies who are at a distance by mouse click on them 
// idea 3 : periodically there will come a boss enemy and it will drop a lot loot when defeated 


const ARENA_SCALE = Math.sqrt(100);

let worldWidth = 0;
let worldHeight = 0;
let cameraX = 0;
let cameraY = 0;
let cameraZoom = 1;
let arenaPattern = null;

let width = 0;
let height = 0;
let lastFrame = 0;
let aimScreenX = 0;
let aimScreenY = 0;

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    width = rect.width;
    height = rect.height;
    aimScreenX = width / 2;
    aimScreenY = height / 2;

    worldWidth = width * ARENA_SCALE;
    worldHeight = height * ARENA_SCALE;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

const keys = new Set();

let state = "menu";
let player;
let enemies = [];
let knives = [];
let projectiles = [];
let skillEffects = [];
let bossAttacks = [];
let bladePickups = [];
let particles = [];
let medkits = [];
let powerups = [];
let medkitSpawnTimer = 0;
let bladePickupSpawnTimer = 0;

let elapsed = 0;
let kills = 0;
let killStreak = 0;
let killStreakTimer = 0;
let spawnTimer = 0;
let damageCooldown = 0;
let currentWave = 1;
let runXP = 0;
let runLevel = 1;
let xpForNextLevel = 6;
let combatTexts = [];
let screenShake = 0;
let toastTimer = 0;
let selectedStyle = "runner";
let selectedMode = "offline";
let hasAimInput = false;
let touchMoveX = 0;
let touchMoveY = 0;
let touchStickPointer = null;
let touchSprintPointer = null;
let touchSprintHeld = false;
let chargeHeld = false;
let chargeStartedAt = 0;
let chargeProgress = 0;
let normalAttackCooldown = 0;
let specialCooldown = 0;
let bossWaveNumber = 0;
let soundEnabled = true;
let musicEnabled = true;
let audioContext = null;
let musicMaster = null;
let musicTimer = null;
let musicStep = 0;
let nextMusicStepAt = 0;
let musicDuck = 1;
let bestSeconds = 0;
let bestKills = 0;
let supabaseClient = null;
let cloudUserId = null;

try {
    bestSeconds = Number(localStorage.getItem("surviveBestTime")) || 0;
    bestKills = Number(localStorage.getItem("surviveBestKills")) || 0;
    const savedStyle = localStorage.getItem("surviveKit");
    if (KITS[savedStyle]) selectedStyle = savedStyle;
    const savedName = localStorage.getItem("survivePlayerName");
    if (savedName) playerNameInput.value = savedName;
    const savedSound = localStorage.getItem("surviveSoundEnabled");
    if (savedSound !== null) soundEnabled = savedSound === "true";
    const savedMusic = localStorage.getItem("surviveMusicEnabled");
    if (savedMusic !== null) musicEnabled = savedMusic === "true";
} catch {
    bestSeconds = 0;
}
bestTime.textContent = formatTime(bestSeconds);
soundButton.textContent = soundEnabled ? "SFX: ON" : "SFX: OFF";
soundButton.setAttribute("aria-pressed", String(soundEnabled));
musicButton.textContent = musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
musicButton.setAttribute("aria-pressed", String(musicEnabled));

function setCombatStyle(style) {
    if (!KITS[style]) return;

    selectedStyle = style;
    for (const button of stylePicker.querySelectorAll("[data-style]")) {
        button.classList.toggle("selected", button.dataset.style === style);
    }
    specialAttackButton.style.borderColor = KITS[style].color;
    specialAttackButton.style.setProperty("--kit-color", KITS[style].color);
    specialAttackButton.style.background = `radial-gradient(circle at 35% 20%, ${KITS[style].color}55, rgba(8,12,22,.94) 72%)`;

    try {
        localStorage.setItem("surviveKit", style);
    } catch {
        // The game still works if browser storage is disabled.
    }

    if (supabaseClient && cloudUserId) saveCloudProgress();
}

stylePicker.addEventListener("click", event => {
    const button = event.target.closest("[data-style]");
    if (button) setCombatStyle(button.dataset.style);
});
setCombatStyle(selectedStyle);

offlineModeButton.addEventListener("click", () => {
    selectedMode = "offline";
    offlineModeButton.classList.add("selected");
    multiplayerModeButton.classList.remove("selected");
    modeNote.textContent = "Offline survival is ready. Your run and upgrades stay on this device.";
});
multiplayerModeButton.addEventListener("click", () => {
    selectedMode = "multiplayer";
    multiplayerModeButton.classList.add("selected");
    offlineModeButton.classList.remove("selected");
    modeNote.textContent = "Online matchmaking is not connected yet. Add your Supabase project URL and publishable key to supabase-config.js, then add the duel room service.";
});

playerNameInput.addEventListener("change", () => {
    playerNameInput.value = playerNameInput.value.trim().slice(0, 20) || "Survivor";
    try {
        localStorage.setItem("survivePlayerName", playerNameInput.value);
    } catch {
        // The name is only a convenience; it is not required to play.
    }
    if (supabaseClient && cloudUserId) saveCloudProgress();
});


function random(min, max) {
    return Math.random() * (max - min) + min;
}
function distance(a,b) {
    return Math.hypot(a.x - b.x, a.y-b.y);
}

function distanceToSegment(pointX, pointY, startX, startY, endX, endY){
    const segmentX = endX - startX;
    const segmentY = endY - startY;
    const lengthSquared = segmentX * segmentX + segmentY * segmentY;

    const projection = Math.max(
        0,
        Math.min(
            1,
            ((pointX - startX) * segmentX + (pointY - startY) * segmentY) / lengthSquared
        )
    );

    const closestX = startX + projection * segmentX;
    const closestY = startY + projection * segmentY;
    return Math.hypot(pointX - closestX, pointY - closestY);
}

function bladeSegmentTouch(
    ax, ay, bx, by, 
    cx, cy, dx, dy, 
    gap
) {
    const firstX = bx - ax;
    const firstY = by - ay;
    const secondX = dx - cx;
    const secondY = dy - cy;
    const denominator = firstX * secondY - firstY * secondX;

    if (Math.abs(denominator) > 0.00001) {
        const offsetX = cx - ax;
        const offsetY = cy - ay;

        const firstPosition = 
        (offsetX*secondY - offsetY*secondX) / denominator;
        const secondPosition = 
        (offsetX*firstY - offsetY*firstX) / denominator;

        if (
            firstPosition >= 0 && firstPosition <= 1 &&
            secondPosition >= 0 && secondPosition <= 1
        ) {
            return true;
        }
    }
    return (
        distanceToSegment(ax, ay, cx, cy, dx, dy) <= gap ||
        distanceToSegment(bx, by, cx, cy, dx, dy) <= gap ||
        distanceToSegment(cx, cy, ax, ay, bx, by) <= gap ||
        distanceToSegment(dx, dy, ax, ay, bx, by) <= gap
    );
}

function formatTime(seconds) {
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const secs = total % 60;

    return (
        String(minutes).padStart(2, "0") +
         ":" +
        String(secs).padStart(2, "0")
         );
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.toggle("toast-visible", Boolean(message));
    clearTimeout(toastTimer);
    if (message) {
        toastTimer = setTimeout(() => toast.classList.remove("toast-visible"), 1500);
    }
}

function getAudioContext() {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
}

function playTone(startHz, endHz, duration, volume, type = "sine", lowpass = 1600, delay = 0) {
    if (!soundEnabled) return;
    try {
        const audio = getAudioContext();
        const start = audio.currentTime + delay;
        const oscillator = audio.createOscillator();
        const filter = audio.createBiquadFilter();
        const gain = audio.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(Math.max(1, startHz), start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endHz), start + duration);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(lowpass, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, Math.min(0.045, volume * 1.8)), start + Math.min(0.018, duration * 0.22));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(filter);
        filter.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
    } catch {
        // Audio is optional; the game still runs if the browser blocks it.
    }
}

function playSfx(name) {
    if (!soundEnabled) return;
    const now = performance.now();
    if (now - (sfxLastPlayed[name] || 0) < (SFX_COOLDOWN_MS[name] || 90)) return;
    sfxLastPlayed[name] = now;

    if (name === "throw") playTone(520, 190, 0.13, 0.014, "triangle", 1300);
    else if (name === "charge") playTone(170, 480, 0.24, 0.019, "sine", 900);
    else if (name === "clash") {
        playTone(610, 360, 0.075, 0.017, "sine", 1500);
        playTone(910, 540, 0.055, 0.007, "triangle", 1900, 0.012);
    } else if (name === "ricochet") {
        playTone(760, 340, 0.14, 0.014, "sine", 1600);
        playTone(520, 690, 0.12, 0.007, "sine", 1800, 0.065);
    } else if (name === "hit") playTone(190, 82, 0.095, 0.02, "triangle", 520);
    else if (name === "pickup" || name === "heal") {
        playTone(name === "heal" ? 440 : 560, name === "heal" ? 740 : 880, 0.17, 0.016, "sine", 2000);
        playTone(name === "heal" ? 554 : 740, name === "heal" ? 880 : 1100, 0.2, 0.009, "sine", 2200, 0.075);
    } else if (name === "upgrade" || name === "wave") {
        playTone(name === "wave" ? 392 : 523, name === "wave" ? 523 : 659, 0.2, 0.012, "sine", 1700);
        playTone(name === "wave" ? 494 : 659, name === "wave" ? 659 : 784, 0.24, 0.01, "sine", 2000, 0.11);
    } else if (name === "damage") playTone(125, 62, 0.18, 0.024, "triangle", 350);
    else if (name === "boss" || name === "death") playTone(name === "boss" ? 105 : 120, 48, 0.38, 0.024, "triangle", 300);
    else if (name === "enemyDown") playTone(245, 150, 0.075, 0.008, "sine", 700);
    else if (name === "ui") playTone(680, 520, 0.055, 0.008, "sine", 1300);
}

const MUSIC_CHORDS = [
    { pad: [110, 130.81, 164.81], notes: [440, 523.25, 659.25, 523.25] },
    { pad: [87.31, 130.81, 174.61], notes: [349.23, 440, 523.25, 440] },
    { pad: [98, 130.81, 164.81], notes: [392, 493.88, 587.33, 493.88] },
    { pad: [98, 123.47, 146.83], notes: [392, 493.88, 587.33, 493.88] },
    { pad: [73.42, 110, 146.83], notes: [293.66, 369.99, 440, 369.99] },
    { pad: [110, 130.81, 164.81], notes: [440, 523.25, 659.25, 523.25] },
    { pad: [87.31, 130.81, 174.61], notes: [349.23, 440, 523.25, 440] },
    { pad: [98, 123.47, 146.83], notes: [392, 493.88, 587.33, 493.88] }
];
const MUSIC_BPM = 78;
const MUSIC_STEP_SECONDS = 60 / MUSIC_BPM / 2;

function scheduleMusicTone(frequency, start, duration, volume, type = "sine", cutoff = 1100) {
    const oscillator = audioContext.createOscillator();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.3);
    gain.gain.setValueAtTime(volume, start + duration * 0.68);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(musicMaster);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
}

function tickMusic() {
    if (!audioContext || !musicMaster) return;
    if (audioContext.currentTime - nextMusicStepAt > 0.5) {
        const skippedSteps = Math.floor((audioContext.currentTime - nextMusicStepAt) / MUSIC_STEP_SECONDS);
        musicStep += skippedSteps;
        nextMusicStepAt += skippedSteps * MUSIC_STEP_SECONDS;
    }
    const lookAhead = audioContext.currentTime + 0.2;
    while (nextMusicStepAt < lookAhead) {
        const stepInBar = musicStep % 8;
        const chord = MUSIC_CHORDS[Math.floor(musicStep / 8) % MUSIC_CHORDS.length];
        if (musicEnabled) {
            if (stepInBar === 0) {
                for (const note of chord.pad) scheduleMusicTone(note, nextMusicStepAt, MUSIC_STEP_SECONDS * 7.7, 0.026, "sine", 720);
                scheduleMusicTone(chord.pad[0] / 2, nextMusicStepAt, MUSIC_STEP_SECONDS * 3.6, 0.05, "triangle", 230);
            }
            if (stepInBar === 0 || stepInBar === 4) {
                scheduleMusicTone(58, nextMusicStepAt, 0.14, 0.022, "sine", 150);
            }
            if (stepInBar % 2 === 0) {
                scheduleMusicTone(chord.notes[stepInBar / 2], nextMusicStepAt, 0.46, 0.018, "sine", 1500);
            }
        }
        nextMusicStepAt += MUSIC_STEP_SECONDS;
        musicStep++;
    }
}

function startMusic() {
    if (!musicEnabled) return;
    try {
        const audio = getAudioContext();
        if (!musicMaster) {
            musicMaster = audio.createGain();
            musicMaster.gain.value = 0;
            musicMaster.connect(audio.destination);
        }
        musicMaster.gain.setTargetAtTime(0.45 * musicDuck, audio.currentTime, 0.5);
        if (musicTimer === null) {
            musicStep = 0;
            nextMusicStepAt = audio.currentTime + 0.1;
            musicTimer = window.setInterval(tickMusic, 100);
        }
    } catch {
        // Music is optional on browsers without Web Audio support.
    }
}

function setMusicDuck(amount) {
    musicDuck = amount;
    if (musicMaster && audioContext) musicMaster.gain.setTargetAtTime(musicEnabled ? 0.45 * amount : 0, audioContext.currentTime, 0.25);
}

soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundButton.textContent = soundEnabled ? "SFX: ON" : "SFX: OFF";
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    try { localStorage.setItem("surviveSoundEnabled", String(soundEnabled)); } catch {}
    if (soundEnabled) playSfx("ui");
});

musicButton.addEventListener("click", () => {
    musicEnabled = !musicEnabled;
    musicButton.textContent = musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
    musicButton.setAttribute("aria-pressed", String(musicEnabled));
    try { localStorage.setItem("surviveMusicEnabled", String(musicEnabled)); } catch {}
    if (musicEnabled) {
        if (musicDuck === 0) musicDuck = state === "playing" ? 1 : 0.12;
        startMusic();
    } else if (musicMaster && audioContext) {
        musicMaster.gain.setTargetAtTime(0, audioContext.currentTime, 0.2);
    }
});

function loadSupabaseLibrary() {
    if (window.supabase?.createClient) return Promise.resolve();

    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        script.onload = resolve;
        script.onerror = () => reject(new Error("Could not load Supabase client library"));
        document.head.append(script);
    });
}

async function startCloudServices() {
    const config = window.SURVIVE_SUPABASE;
    if (!config?.url || !config?.publishableKey) {
        cloudStatus.textContent = "LOCAL SAVE · SUPABASE NOT SET UP";
        return;
    }

    try {
        await loadSupabaseLibrary();
        supabaseClient = window.supabase.createClient(
            config.url,
            config.publishableKey
        );

        const { data: sessionData, error: sessionError } =
            await supabaseClient.auth.getSession();
        if (sessionError) throw sessionError;

        let user = sessionData.session?.user;
        if (!user) {
            const { data, error } = await supabaseClient.auth.signInAnonymously();
            if (error) throw error;
            user = data.user;
        }

        cloudUserId = user.id;
        cloudStatus.textContent = "CLOUD SAVE CONNECTED";
        await loadCloudProgress();
    } catch (error) {
        console.warn("Cloud saves are unavailable:", error.message);
        cloudStatus.textContent = "LOCAL SAVE · CLOUD OFFLINE";
    }
}

async function loadCloudProgress() {
    if (!supabaseClient || !cloudUserId) return;

    const { data, error } = await supabaseClient
        .from("player_saves")
        .select("best_time, best_kills, preferred_kit, display_name")
        .eq("user_id", cloudUserId)
        .maybeSingle();
    if (error) throw error;

    if (data) {
        if (Number(data.best_time) > bestSeconds) {
            bestSeconds = Number(data.best_time);
            bestKills = Number(data.best_kills) || 0;
        } else if (Number(data.best_time) === bestSeconds) {
            bestKills = Math.max(bestKills, Number(data.best_kills) || 0);
        }
        bestTime.textContent = formatTime(bestSeconds);
        try {
            localStorage.setItem("surviveBestTime", bestSeconds);
            localStorage.setItem("surviveBestKills", bestKills);
        } catch {
            // Cloud progress remains available even if local storage is blocked.
        }
        if (KITS[data.preferred_kit]) {
            setCombatStyle(data.preferred_kit);
        }
        if (data.display_name) playerNameInput.value = data.display_name;
    }

    await refreshLeaderboard();
    await saveCloudProgress();
}

async function saveCloudProgress() {
    if (!supabaseClient || !cloudUserId) return;

    const displayName = playerNameInput.value.trim().slice(0, 20) || "Survivor";
    const saveRow = {
        user_id: cloudUserId,
        best_time: Math.floor(bestSeconds),
        best_kills: Math.floor(bestKills),
        preferred_kit: selectedStyle,
        display_name: displayName,
        updated_at: new Date().toISOString()
    };
    const { error: saveError } = await supabaseClient
        .from("player_saves")
        .upsert(saveRow, { onConflict: "user_id" });
    if (saveError) {
        console.warn("Cloud save failed:", saveError.message);
        cloudStatus.textContent = "LOCAL SAVE · CLOUD SAVE FAILED";
        return;
    }

    if (bestSeconds > 0) {
        const { error: scoreError } = await supabaseClient
            .from("leaderboard")
            .upsert({
                user_id: cloudUserId,
                display_name: displayName,
                best_time: Math.floor(bestSeconds),
                best_kills: bestKills,
                updated_at: new Date().toISOString()
            }, { onConflict: "user_id" });
        if (scoreError) {
            console.warn("Leaderboard update failed:", scoreError.message);
        }
    }

    try {
        await refreshLeaderboard();
    } catch (error) {
        console.warn("Leaderboard could not be refreshed:", error.message);
    }
}

async function refreshLeaderboard() {
    if (!supabaseClient) return;

    const { data, error } = await supabaseClient
        .from("leaderboard")
        .select("display_name, best_time, best_kills")
        .order("best_time", { ascending: false })
        .limit(10);
    if (error) throw error;

    leaderboardList.replaceChildren();
    if (!data.length) {
        const emptyItem = document.createElement("li");
        emptyItem.textContent = "No scores yet. Be the first.";
        leaderboardList.append(emptyItem);
        return;
    }

    for (const entry of data) {
        const item = document.createElement("li");
        item.textContent = `${entry.display_name} · ${formatTime(entry.best_time)} · ${entry.best_kills} KOs`;
        leaderboardList.append(item);
    }
}

// new game ke liye 

function createOrbitBlade(angle = random(0, Math.PI * 2)) {
    return {
        angle,
        radius: player ? player.orbitRadius : 42,
        damage: 1,
        clashStrength: 3,
        hitCooldowns: new Map()
    };
}

function resetGame() {
    const kit = KITS[selectedStyle];
    cameraZoom = 1;

    player = {
        x: worldWidth / 2,
        y: worldHeight / 2,
        radius: 12,
        orbitRadius: 42,
        bladeColor: kit.color,
        bladeStyle: "standard",
        projectileBonus: 0,
        speed: kit.speed,
        health: kit.health,
        maxHealth: kit.health,
        pickupRadius: kit.pickupRadius,
        attackRate: 1,
        ricochetBounces: 4,
        stamina: 5,
        sprintLocked: false,
        maxStamina: 5,
        spinBoost: 0,
    };

    updateCamera();

    enemies = [];
    knives = [];
    projectiles = [];
    skillEffects = [];
    combatTexts = [];
    bossAttacks = [];
    particles = [];
    bladePickups = [];
    medkits = [];
    powerups = [];
    medkitSpawnTimer = random(15, 35);
    bladePickupSpawnTimer = random(5, 10);
    currentWave = 1;
    runXP = 0;
    runLevel = 1;
    xpForNextLevel = 6;
    screenShake = 0;

    elapsed = 0;
    kills = 0;
    killStreak = 0;
    killStreakTimer = 0;
    spawnTimer = 0.8;
    damageCooldown = 0;
    normalAttackCooldown = 0;
    specialCooldown = 0;
    chargeHeld = false;
    chargeProgress = 0;
    bossWaveNumber = 0;
    hasAimInput = false;
    touchMoveX = 0;
    touchMoveY = 0;
    clearTouchSprint();
    keys.clear();

    for (let i = 0; i < kit.blades; i++) {
        knives.push(createOrbitBlade((Math.PI * 2 * i) / kit.blades));
    }
    updateHUD();
}

// yaha se game controls 

function startGame() {
    if (selectedMode === "multiplayer") {
        showToast("ONLINE DUELS NEED A MATCHMAKING SERVER");
        return;
    }
    resetGame();

    state = "playing";

    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    upgradeOverlay.classList.add("hidden");

    showToast("SURVIVE");
    setMusicDuck(1);
    startMusic();
    playSfx("ui");
    lastFrame = performance.now();
}

function pauseGame() {
    if (state !== "playing") return;

    state = "paused";
    setMusicDuck(0.025);
    keys.clear();
    chargeHeld = false;
    chargeProgress = 0;
    touchMoveX = 0;
    touchMoveY = 0;
    clearTouchSprint();
    pauseOverlay.classList.remove("hidden");
}

function resumeGame() {
    if (state !== "paused") return;

    state = "playing";
    setMusicDuck(1);
    keys.clear();
    pauseOverlay.classList.add("hidden");
    lastFrame = performance.now();
}

function returnToMenu() {
    state = "menu";
    setMusicDuck(0.12);
    keys.clear();
    clearTouchSprint();

    pauseOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    upgradeOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");

    showToast("");
}

function endGame() {
if (state !== "playing") return;

state = "gameover";
setMusicDuck(0.07);

finalKills.textContent = kills;

if (elapsed > bestSeconds) {
    bestSeconds = Math.floor(elapsed);
    bestKills = kills;

    try {
        localStorage.setItem("surviveBestTime", bestSeconds);
        localStorage.setItem("surviveBestKills", bestKills);
    } catch {

    }
}

bestTime.textContent = formatTime(bestSeconds);
gameOverBestTime.textContent = formatTime(bestSeconds);

gameOverOverlay.classList.remove("hidden");

playSfx("death");
setMusicDuck(0.07);
    saveCloudProgress();
}

startButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", pauseGame);
resumeButton.addEventListener("click", resumeGame);
restartButton.addEventListener("click", startGame);
mainMenuButton.addEventListener("click", returnToMenu);
pauseRestartButton.addEventListener("click", startGame)

window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
           .includes(key)
    ){
        event.preventDefault();
    }
    if (state === "playing") keys.add(key);

    if (state === "playing" && key === "f" && !event.repeat) {
        fireKnife();
    }
    if (state === "playing" && key === "q" && !event.repeat) {
        castBladeSpecial();
    }
    if (state === "playing" && key === "e" && !event.repeat) {
        startChargeAttack();
    }

    if (key === "escape" || key === "p") {
        if (state === "playing") pauseGame();
        else if (state === "paused") resumeGame();
    }
});

window.addEventListener("keyup", event => {
    const key = event.key.toLowerCase();
    keys.delete(key);

    if (key === "shift" && player) {
        player.sprintLocked = false;
    }

    if (key === "e" && chargeHeld) releaseChargeAttack();
});

window.addEventListener("blur", () => {
    keys.clear();
    touchMoveX = 0;
    touchMoveY = 0;
    clearTouchSprint();
    chargeHeld = false;
    moveStickKnob.style.transform = "translate(0, 0)";
 
    if (state === "playing") pauseGame();
});

function aimFromPointer(event) {
    // A mobile movement joystick also sends pointermove events; touch aim is set by tapping the arena.
    if (event.pointerType === "touch" && event.type === "pointermove") return;
    const rect = canvas.getBoundingClientRect();
    aimScreenX = Math.max(0, Math.min(width, event.clientX - rect.left));
    aimScreenY = Math.max(0, Math.min(height, event.clientY - rect.top));
    hasAimInput = true;
}

function getAimWorld() {
    if (player && !hasAimInput) {
        const angle = player.aimAngle || 0;
        return {
            x: player.x + Math.cos(angle) * 180,
            y: player.y + Math.sin(angle) * 180
        };
    }
    return {
        x: cameraX + aimScreenX / cameraZoom,
        y: cameraY + aimScreenY / cameraZoom
    };
}

// Keep hover on HUD controls from overwriting the player's last aim point.
canvas.addEventListener("pointermove", aimFromPointer);
canvas.addEventListener("pointerdown", event => {
    if (state !== "playing") return;
    aimFromPointer(event);
    if (event.pointerType === "touch" || event.button === 0) fireKnife();
});
canvas.addEventListener("contextmenu", event => event.preventDefault());

function fireKnife(charged = false, heldSeconds = 0, special = false) {
    if (state !== "playing" || (!special && normalAttackCooldown > 0)) return false;
    if (knives.length === 0) {
        showToast("EMPTY ORBIT · FIND A BLADE");
        return false;
    }

    const target = getAimWorld();
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const length = Math.hypot(dx, dy) || 1;
    const power = charged ? Math.min(1, heldSeconds / 1.2) : 0;
    const baseDamage = charged
        ? 32 + Math.floor(power * 14)
        : special
            ? 30
            : 24;
    const aimAngle = Math.atan2(dy, dx);
    let selectedKnifeIndex = 0;
    let smallestAngleDifference = Infinity;

    for (let i = 0; i < knives.length; i++) {
        const difference = Math.abs(Math.atan2(
            Math.sin(knives[i].angle - aimAngle),
            Math.cos(knives[i].angle - aimAngle)
        ));
        if (difference < smallestAngleDifference) {
            smallestAngleDifference = difference;
            selectedKnifeIndex = i;
        }
    }

    // Remove the orbit blade nearest the aim direction and launch that exact blade.
    const orbitKnife = knives.splice(selectedKnifeIndex, 1)[0];
    const startX = Number.isFinite(orbitKnife.x)
        ? orbitKnife.x
        : player.x + Math.cos(orbitKnife.angle) * orbitKnife.radius;
    const startY = Number.isFinite(orbitKnife.y)
        ? orbitKnife.y
        : player.y + Math.sin(orbitKnife.angle) * orbitKnife.radius;

    projectiles.push({
        x: startX,
        y: startY,
        vx: (dx / length) * (charged ? 690 : special ? 590 : 560),
        vy: (dy / length) * (charged ? 690 : special ? 590 : 560),
        radius: charged ? 10 : 8,
        damage: orbitKnife.damage + baseDamage + (player.projectileBonus || 0),
        life: special ? 2.8 : charged ? 1.5 : 1.3,
        charged,
        special,
        bladeStyle: player.bladeStyle,
        spin: 0,
        pierces: charged ? 2 : 0,
        bounces: special ? player.ricochetBounces : 0,
        hitEnemies: new Set(),
        color: player.bladeColor || (special ? "#ffc766" : "#d9fffb")
    });

    normalAttackCooldown = (charged ? 0.8 : 0.42) * (player.attackRate || 1);
    if (special) specialCooldown = 7;
    showCombatText(startX, startY - 17, "-1 BLADE", "#ffc766", 10);
    playSfx(special ? "ricochet" : charged ? "charge" : "throw");
    updateHUD();
    return true;
}

function castBladeSpecial() {
    if (state !== "playing" || specialCooldown > 0) return;
    fireKnife(false, 0, true);
}

function startChargeAttack() {
    if (state !== "playing" || chargeHeld) return;
    chargeHeld = true;
    chargeStartedAt = performance.now();
    chargeProgress = 0;
}

function releaseChargeAttack() {
    if (!chargeHeld) return;
    chargeHeld = false;
    const heldSeconds = Math.min(1.2, (performance.now() - chargeStartedAt) / 1000);
    chargeProgress = heldSeconds / 1.2;
    fireKnife(heldSeconds >= 0.2, heldSeconds);
    chargeProgress = 0;
}

normalAttackButton.addEventListener("click", () => fireKnife());
specialAttackButton.addEventListener("click", castBladeSpecial);

chargeAttackButton.addEventListener("pointerdown", event => {
    event.preventDefault();
    chargeAttackButton.setPointerCapture(event.pointerId);
    startChargeAttack();
});
chargeAttackButton.addEventListener("pointerup", releaseChargeAttack);
chargeAttackButton.addEventListener("pointercancel", releaseChargeAttack);

function clearTouchSprint() {
    touchSprintPointer = null;
    touchSprintHeld = false;
    touchSprintButton.classList.remove("active");
    touchSprintButton.setAttribute("aria-pressed", "false");
    if (player) player.sprintLocked = false;
}

touchSprintButton.addEventListener("pointerdown", event => {
    if (state !== "playing") return;
    event.preventDefault();
    touchSprintPointer = event.pointerId;
    touchSprintButton.setPointerCapture(event.pointerId);
    touchSprintHeld = true;
    touchSprintButton.classList.add("active");
    touchSprintButton.setAttribute("aria-pressed", "true");
});

function releaseTouchSprint(event) {
    if (event.pointerId !== touchSprintPointer) return;
    clearTouchSprint();
}

touchSprintButton.addEventListener("pointerup", releaseTouchSprint);
touchSprintButton.addEventListener("pointercancel", releaseTouchSprint);
touchSprintButton.addEventListener("lostpointercapture", releaseTouchSprint);

function setMoveStick(event) {
    const rect = moveStick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxDistance = rect.width * 0.34;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const length = Math.hypot(dx, dy);
    if (length > maxDistance) {
        dx = (dx / length) * maxDistance;
        dy = (dy / length) * maxDistance;
    }

    touchMoveX = dx / maxDistance;
    touchMoveY = dy / maxDistance;
    moveStickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

moveStick.addEventListener("pointerdown", event => {
    event.preventDefault();
    touchStickPointer = event.pointerId;
    moveStick.setPointerCapture(event.pointerId);
    setMoveStick(event);
});
moveStick.addEventListener("pointermove", event => {
    if (event.pointerId === touchStickPointer) setMoveStick(event);
});
function releaseMoveStick(event) {
    if (event.pointerId !== touchStickPointer) return;
    touchStickPointer = null;
    touchMoveX = 0;
    touchMoveY = 0;
    moveStickKnob.style.transform = "translate(0, 0)";
}
moveStick.addEventListener("pointerup", releaseMoveStick);
moveStick.addEventListener("pointercancel", releaseMoveStick);

function showSkillBurst(x, y, color, radius) {
    skillEffects.push({ x, y, color, radius, life: 0.55, maxLife: 0.55 });
    createParticles(x, y, 18, color);
}

function dealRawDamage(enemy, amount) {
    if (enemy.health <= 0) return;
    enemy.health -= amount;
    if (enemy.health <= 0) defeatEnemy(enemy);
}

function showCombatText(x, y, text, color = "#ffffff", size = 13) {
    combatTexts.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
}

const RUN_UPGRADES = [
    { title: "RAZOR EDGE", detail: "+1 orbit damage and +4 thrown blade damage", apply: () => { knives.forEach(knife => knife.damage += 1); player.projectileBonus = (player.projectileBonus || 0) + 4; } },
    { title: "QUICK DRAW", detail: "Throw blades 18% faster", apply: () => player.attackRate *= 0.82 },
    { title: "HARDENED CORE", detail: "+25 max health, heal 25, and grow larger", apply: () => { player.maxHealth += 25; player.health = Math.min(player.maxHealth, player.health + 25); player.radius += 1.5; } },
    { title: "BLADE MAGNET", detail: "All orbiting blades move farther away", apply: () => { player.orbitRadius += 7; knives.forEach(knife => knife.radius = player.orbitRadius); } },
    { title: "FIELD CACHE", detail: "Add two fresh blades to your orbit", apply: () => { for (let i = 0; i < 2; i++) knives.push(createOrbitBlade()); } },
    { title: "RICOCHET ROUTE", detail: "Q can chain through two more enemies", apply: () => player.ricochetBounces += 2 },
    { title: "WIDE CLEAVER", detail: "Change blade shape and power up all three throws", apply: () => { player.bladeStyle = "heavy"; player.projectileBonus += 5; knives.forEach(knife => knife.damage += 1); } },
    { title: "PRISM EDGE", detail: "Change blade glow and add damage to every attack", apply: () => { player.bladeColor = "#8de8ff"; player.projectileBonus += 3; knives.forEach(knife => knife.damage += 1); } }
];

function openUpgradeChoice() {
    if (state !== "playing") return;
    state = "upgrade";
    setMusicDuck(0.4);
    keys.clear();
    chargeHeld = false;
    upgradeChoices.replaceChildren();
    const options = [...RUN_UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);

    for (const upgrade of options) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "upgrade-choice";
        button.innerHTML = `<strong>${upgrade.title}</strong><span>${upgrade.detail}</span>`;
        button.addEventListener("click", () => {
            upgrade.apply();
            runLevelLabel.textContent = `LEVEL ${runLevel}`;
            upgradeOverlay.classList.add("hidden");
            playSfx("upgrade");
            if (runXP >= xpForNextLevel) {
                runXP -= xpForNextLevel;
                runLevel++;
                xpForNextLevel += 2;
                state = "playing";
                openUpgradeChoice();
            } else {
                state = "playing";
                setMusicDuck(1);
                lastFrame = performance.now();
            }
            updateHUD();
        });
        upgradeChoices.append(button);
    }

    upgradeOverlay.classList.remove("hidden");
}

function awardRunXP(amount) {
    runXP += amount;
    if (runXP >= xpForNextLevel && state === "playing") {
        runXP -= xpForNextLevel;
        runLevel++;
        xpForNextLevel += 2;
        openUpgradeChoice();
    }
}

function defeatEnemy(enemy) {
    if (enemy.defeated) return;
    enemy.defeated = true;
    enemy.health = 0;
    kills++;
    killStreak++;
    killStreakTimer = 4.5;
    const streakBonus = killStreak % 5 === 0 ? 2 : 0;
    awardRunXP((enemy.boss ? 10 : enemy.tier === 2 ? 3 : 1) + streakBonus);

    if (!enemy.boss && killStreak % 5 === 0 && bladePickups.length < 100) {
        bladePickups.push({ x: enemy.x, y: enemy.y, angle: random(0, Math.PI * 2) });
        showToast(`KILL STREAK x${killStreak} · BLADE CACHE`);
        playSfx("upgrade");
    }

    if (enemy.boss) {
        setMusicDuck(1);
        showToast("CHAMPION DEFEATED · LOOT DROPPED");
        for (let i = 0; i < 4; i++) {
            bladePickups.push({
                x: Math.max(20, Math.min(worldWidth - 20, enemy.x + Math.cos(i * Math.PI / 2) * 38)),
                y: Math.max(20, Math.min(worldHeight - 20, enemy.y + Math.sin(i * Math.PI / 2) * 38)),
                angle: random(0, Math.PI * 2)
            });
        }
        spawnSpinPowerup(enemy.x, enemy.y);
        medkits.push({ x: enemy.x, y: enemy.y, pulse: 0 });
        bossAttacks = [];
        bossHealth.classList.add("hidden");
    } else {
        showCombatText(enemy.x, enemy.y - enemy.radius - 8, "ELIMINATED", "#eafaff", 10);
        if (medkits.length < 10 && Math.random() < 0.14) {
            medkits.push({ x: enemy.x, y: enemy.y, pulse: 0 });
        }
        const bladeDropChance = enemy.tier === 2 ? 0.62 : 0.34;
        if (bladePickups.length < 100 && Math.random() < bladeDropChance) {
            bladePickups.push({ x: enemy.x, y: enemy.y, angle: random(0, Math.PI * 2) });
        }
        if (Math.random() < 0.08) spawnSpinPowerup(enemy.x, enemy.y);
    }

    const enemyColor = enemy.spriteType === "robot" ? "#ffc766" : "#ff5687";
    createParticles(enemy.x, enemy.y, enemy.boss ? 36 : 14, enemyColor);
    playSfx(enemy.boss ? "death" : "enemyDown");
}

//yaha monster banaunga 

function spawnEnemy(){
 if (enemies.length >= Math.min(12, 5 + Math.floor(currentWave * 0.65))) return;
 const side = Math.floor(Math.random() * 4);

 let x;
 let y;

 if (side === 0){
    x = random(cameraX, cameraX + width);
    y = Math.max(0, cameraY -20);
 } else if (side === 1){
    x = Math.min(worldWidth, cameraX + width + 20);
    y = random(cameraY, cameraY + height);
 } else if (side === 2) {
    x = random(cameraX, cameraX + width);
    y = Math.min(worldHeight, cameraY + height +20);
 } else {
    x = Math.max(0, cameraX - 20);
    y = random(cameraY, cameraY + height);
 }


 const tier2Unlocked = currentWave >= 3 || runLevel >= 3;
 const tier1Alive = enemies.filter(enemy => enemy.tier === 1).length;
 const forceTier2 = tier2Unlocked && tier1Alive >= 9;

 const tier2Chance = Math.max(0.05, Math.min(0.24, 0.07 + (currentWave - 1) * 0.015 + (knives.length - 3) * 0.02));
 const isTier2 = tier2Unlocked && (forceTier2 || Math.random() < tier2Chance);

 const tier = isTier2 ? 2 :1;
 const enemyKnifeCount = isTier2 ? Math.floor(random(1,3)) : 0;
 const variant = isTier2
    ? "duelist"
    : currentWave >= 3 && Math.random() < 0.18
        ? "brute"
        : currentWave >= 2 && Math.random() < 0.3
            ? "runner"
            : "raider";
 const waveHealth = Math.floor((currentWave - 1) * 1.35);
 const maxHealth = tier === 2 ? 34 + waveHealth : variant === "brute" ? 28 + waveHealth : 22 + waveHealth;
 const spriteType = tier === 2 || variant === "brute" || Math.random() < 0.3
    ? "robot"
    : "zombie";

 enemies.push({
    x,
    y,
    tier,
    variant,
    boss: false,
    spriteType,
    knives: enemyKnifeCount,
    knifeAngle: random(0, Math.PI * 2),
    bladeClashCooldown: 0,
    radius: tier === 2 ? random(12, 16) : random(9, 14),
     speed: (tier === 2 ? random(38, 48) : variant === "runner" ? random(58, 68) : variant === "brute" ? random(23, 29) : random(30, 40))
     + Math.min(currentWave * 0.7, 10),
    health: maxHealth,
    maxHealth,
    attackCooldown: 0
 });
}

function spawnBoss() {
    const bossX = Math.max(
        35,
        Math.min(worldWidth - 35, player.x + width * 0.34)
    );
    const bossY = Math.max(
        35,
        Math.min(worldHeight - 35, player.y - height * 0.22)
    );
    const bossType = Math.floor((currentWave - 4) / 3) % 3;
    const bossNames = ["BREACHER", "ARTILLERY", "REAPER"];
    const bossPatterns = ["quake", "fan", "sweep"];
    const maxHealth = 140 + currentWave * 18;

    enemies.push({
        x: bossX,
        y: bossY,
        tier: 3,
        variant: bossNames[bossType],
        bossPattern: bossPatterns[bossType],
        sightRange: 620,
        boss: true,
        spriteType: "robot",
        knives: 0,
        knifeAngle: 0,
        radius: 31,
        speed: 38 + Math.min(currentWave, 12),
        health: maxHealth,
        maxHealth,
        attackCooldown: 0,
        bossAttackTimer: 1.8
    });

    bossHealth.classList.remove("hidden");
    setMusicDuck(1.2);
    showToast(`${bossNames[bossType]} INCOMING`);
    playSfx("boss");
}

function spawnBladePickup() {
    if (bladePickups.length >= 100) return;

    bladePickups.push({
        x: random (30, worldWidth - 30),
        y: random(30, worldHeight - 30),
        angle: random(0, Math.PI*2),
    });
}

function updateBladePickups(dt) {
    for (const blade of bladePickups) {
        blade.angle += dt * 1.8;
    }
}

function spawnMedkit(){
    if (medkits.length >= 30) return;

    medkits.push({
        x: random(30, worldWidth - 30),
        y: random(30, worldHeight -30),
        pulse: 0
    });
}

function spawnSpinPowerup(x, y) {
    if (powerups.length >= 3) return;
    powerups.push({ x, y, pulse: 0 });
}

function updatePowerups(dt) {
    player.spinBoost = Math.max(0, player.spinBoost - dt);

    for (let i = powerups.length - 1; i >= 0; i--) {
        const powerup = powerups[i];
        powerup.pulse += dt;

        if (distance(player, powerup) < player.radius + 17) {
            player.spinBoost = 8;
            powerups.splice(i, 1);
            showToast("BLADE FRENZY · 8 SECONDS");
            createParticles(powerup.x, powerup.y, 16, "#ffc766");
            playSfx("upgrade");
        }
    }
}

function updateMedKits(dt) {
    medkitSpawnTimer -= dt;

    if (medkitSpawnTimer <= 0 ){
        spawnMedkit();
        medkitSpawnTimer = random(5, 20);
    }

    for (let i = medkits.length -1; i >=0; i--) {
        const medKit = medkits[i];
        medKit.pulse += dt;

        const touching = distance(player, medKit) < player.radius +14;
        const needsHealth = player.health < player.maxHealth;

        if (touching && needsHealth) {
            player.health = Math.min(player.maxHealth, player.health +35);
            medkits.splice(i, 1);

            createParticles(medKit.x, medKit.y, 12, "#71ff9b");
            showToast("+35 HEALTH");
            playSfx("heal");
        }
    }
}

function createParticles(x, y, amount = 7, color = "#ff5687") {
    for (let i = 0; i < amount; i++) {
        const angle = random(0, Math.PI * 2);
        const speed = random(35,125);
        const life = random(0.2, 0.5);

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life,
            maxLife: life,
            color
        });
    }
}  

// hamara update hoga idhar

function updatePlayer(dt) {
    let dx = 0;
    let dy = 0;

    if (keys.has("w") || keys.has("arrowup")) dy--;
    if (keys.has("s") || keys.has("arrowdown")) dy++;
    if (keys.has("a") || keys.has("arrowleft")) dx--;
    if (keys.has("d") || keys.has("arrowright")) dx++;

    dx += touchMoveX;
    dy += touchMoveY;

    const length = Math.hypot(dx, dy);

    if (length > 0) {
        dx /= length;
        dy /= length;
    }

    const isMoving = length > 0;
    const aim = getAimWorld();
    player.aimAngle = Math.atan2(aim.y - player.y, aim.x - player.x);
    const shiftHeld = keys.has("shift") || touchSprintHeld;
    const isSprinting = shiftHeld && isMoving && player.stamina >0 && !player.sprintLocked;
    player.isSprinting = isSprinting;

    if (player.sprintLocked) {
        player.stamina = Math.min(
            player.maxStamina,
            player.stamina + dt * 0.5
        );
    } else if (isSprinting){
        player.stamina = Math.max(0, player.stamina -dt);

        if (player.stamina === 0){
            player.sprintLocked = true;
        }
    } else if (!shiftHeld){
        player.stamina = Math.min(
            player.maxStamina,
            player.stamina + dt * 0.5
        );
    }

    const targetZoom = isSprinting ? 0.82 : 1;
    cameraZoom += (targetZoom - cameraZoom) * Math.min(1, dt*5);


    const moveSpeed = isSprinting
    ? player.speed * 1.9
    : player.speed;

    player.x += dx * moveSpeed * dt;
    player.y += dy * moveSpeed * dt;
    
    player.x = Math.max(
        player.radius,
        Math.min(worldWidth - player.radius, player.x)

    );
    player.y = Math.max(
        player.radius,
        Math.min(worldHeight - player.radius, player.y)
    );

    for (let i = bladePickups.length - 1; i >=0; i--) {
        const pickup = bladePickups[i];

        if (distance(player, pickup) < player.radius + 17 * player.pickupRadius) {
            knives.push(createOrbitBlade());

            bladePickups.splice(i, 1);
            showToast("+1 Blade");
            playSfx("pickup", 0.6);
            createParticles(player.x, player.y, 12, player.bladeColor || "#ffc766");
            showSkillBurst(player.x, player.y, player.bladeColor || "#ffc766", 44);
            screenShake = Math.max(screenShake, 2.2);
        }
    }
}

function damagePlayer(amount) {
    if (damageCooldown > 0 || state !== "playing") return;

    player.health -= amount;
    damageCooldown = 0.75;
    createParticles(player.x, player.y, 6, "#ff5687");
    playSfx("damage");

    if (player.health <= 0) {
        player.health = 0;
        updateHUD();
        endGame();
    }
}

function updateProjectiles(dt) {
    normalAttackCooldown = Math.max(0, normalAttackCooldown - dt);
    specialCooldown = Math.max(0, specialCooldown - dt);
    damageCooldown = Math.max(0, damageCooldown - dt);

    if (chargeHeld) {
        chargeProgress = Math.min(1, (performance.now() - chargeStartedAt) / 1200);
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
        const projectile = projectiles[i];
        const previousX = projectile.x;
        const previousY = projectile.y;
        projectile.x += projectile.vx * dt;
        projectile.y += projectile.vy * dt;
        projectile.spin += dt * (projectile.special ? 13 : projectile.charged ? 8 : 5);
        projectile.life -= dt;

        const hitEnemy = enemies.find(enemy =>
            enemy.health > 0 &&
            !projectile.hitEnemies.has(enemy) &&
            distanceToSegment(enemy.x, enemy.y, previousX, previousY, projectile.x, projectile.y) <
                enemy.radius + projectile.radius + (projectile.special ? 16 : 11)
        );

        if (hitEnemy) {
            projectile.hitEnemies.add(hitEnemy);
            dealRawDamage(hitEnemy, projectile.damage);
            createParticles(projectile.x, projectile.y, projectile.charged ? 12 : 5, projectile.color);
            showSkillBurst(hitEnemy.x, hitEnemy.y, projectile.color, hitEnemy.radius + (projectile.special ? 28 : 16));
            showCombatText(hitEnemy.x, hitEnemy.y - hitEnemy.radius - 10, `-${projectile.damage}`, projectile.color, 11);
            screenShake = Math.max(screenShake, projectile.charged ? 3 : 1.2);
            if (projectile.special && projectile.bounces > 0) {
                const nextTarget = enemies
                    .filter(enemy => enemy.health > 0 && !projectile.hitEnemies.has(enemy))
                    .sort((first, second) => distance(hitEnemy, first) - distance(hitEnemy, second))[0];
                if (nextTarget) {
                    const bounceX = nextTarget.x - hitEnemy.x;
                    const bounceY = nextTarget.y - hitEnemy.y;
                    const bounceLength = Math.hypot(bounceX, bounceY) || 1;
                    const speed = Math.hypot(projectile.vx, projectile.vy);
                    projectile.x = hitEnemy.x;
                    projectile.y = hitEnemy.y;
                    projectile.vx = (bounceX / bounceLength) * speed;
                    projectile.vy = (bounceY / bounceLength) * speed;
                    projectile.bounces--;
                    projectile.damage = Math.max(4, Math.floor(projectile.damage * 0.82));
                    showCombatText(hitEnemy.x, hitEnemy.y - 24, "CHAIN!", "#ffc766", 15);
                    continue;
                }
                projectiles.splice(i, 1);
            } else if (projectile.pierces > 0) {
                projectile.pierces--;
            } else {
                projectiles.splice(i, 1);
            }
        } else if (
            projectile.life <= 0 ||
            projectile.x < 0 || projectile.x > worldWidth ||
            projectile.y < 0 || projectile.y > worldHeight
        ) {
            projectiles.splice(i, 1);
        }
    }

    skillEffects = skillEffects.filter(effect => {
        effect.life -= dt;
        return effect.life > 0;
    });

    for (let i = bossAttacks.length - 1; i >= 0; i--) {
        const attack = bossAttacks[i];
        if (attack.type === "knife") {
            attack.x += attack.vx * dt;
            attack.y += attack.vy * dt;
            attack.life -= dt;
            if (distance(player, attack) < attack.radius + player.radius) {
                damagePlayer(8);
                bossAttacks.splice(i, 1);
            } else if (attack.life <= 0 || attack.x < 0 || attack.x > worldWidth || attack.y < 0 || attack.y > worldHeight) {
                bossAttacks.splice(i, 1);
            }
            continue;
        }
        if (attack.type === "knifeFan") {
            attack.timer -= dt;
            if (attack.timer <= 0) {
                const bladeCount = 7;
                const spread = 0.72;
                for (let blade = 0; blade < bladeCount; blade++) {
                    const angle = attack.angle - spread + (spread * 2 * blade) / (bladeCount - 1);
                    const speed = 215;
                    bossAttacks.push({
                        type: "knife",
                        x: attack.x,
                        y: attack.y,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        angle,
                        radius: 7,
                        life: 2.6
                    });
                }
                bossAttacks.splice(i, 1);
            }
            continue;
        }
        if (!attack.exploded) {
            attack.timer -= dt;
            if (attack.timer <= 0) {
                attack.exploded = true;
                attack.life = 0.22;
                const hit = attack.type === "sweep"
                    ? distanceToSegment(player.x, player.y, attack.startX, attack.startY, attack.endX, attack.endY) < attack.width + player.radius
                    : distance(player, attack) < attack.radius + player.radius;
                if (hit) {
                    damagePlayer(13);
                }
            }
        } else {
            attack.life -= dt;
            if (attack.life <= 0) bossAttacks.splice(i, 1);
        }
    }
}

function updateCamera() {
    if (!player) return;

    const viewWidth = width / cameraZoom;
    const viewHeight = height/cameraZoom;

    cameraX = Math.max(
        0,
        Math.min(worldWidth -viewWidth, player.x - viewWidth / 2)
    );

    cameraY = Math.max(
        0,
        Math.min(worldHeight - viewHeight, player.y - viewHeight /2)
    );
}


// chaku

function updateKnives(dt) {
    if (knives.length === 0) return;

    knives[0].angle += dt * (player.spinBoost > 0 ? 4.8 : 2.8);
    for (let i = 0; i < knives.length; i++) {
        const knife = knives[i];
        knife.angle = knives[0].angle + (Math.PI * 2 * i) / knives.length;
        knife.x = player.x + Math.cos(knife.angle) * knife.radius;
        knife.y = player.y + Math.sin(knife.angle) * knife.radius;

        const rodAngle = knife.angle + Math.PI / 1.75;
        const startX = knife.x + Math.sin(rodAngle) * 20;
        const startY = knife.y - Math.cos(rodAngle) * 20;
        const endX = knife.x - Math.sin(rodAngle) * 20;
        const endY = knife.y + Math.cos(rodAngle) * 20;

        for (const enemy of enemies) {
            if (enemy.health <= 0) continue;
            const cooldown = knife.hitCooldowns.get(enemy) || 0;
            if (cooldown > 0) {
                knife.hitCooldowns.set(enemy, Math.max(0, cooldown - dt));
                continue;
            }

            let blockedByEnemyBlade = false;
            if (enemy.tier === 2 && enemy.knives > 0) {
                for (let j = 0; j < enemy.knives; j++) {
                    const enemyAngle = enemy.knifeAngle + (Math.PI * 2 * j) / enemy.knives;
                    const orbitRadius = enemy.radius + 18;
                    const enemyKnifeX = enemy.x + Math.cos(enemyAngle) * orbitRadius;
                    const enemyKnifeY = enemy.y + Math.sin(enemyAngle) * orbitRadius;
                    const enemyRodAngle = enemyAngle + Math.PI / 1.75;
                    const enemyStartX = enemyKnifeX + Math.sin(enemyRodAngle) * 11;
                    const enemyStartY = enemyKnifeY - Math.cos(enemyRodAngle) * 11;
                    const enemyEndX = enemyKnifeX - Math.sin(enemyRodAngle) * 11;
                    const enemyEndY = enemyKnifeY + Math.cos(enemyRodAngle) * 11;

                    if (!bladeSegmentTouch(startX, startY, endX, endY, enemyStartX, enemyStartY, enemyEndX, enemyEndY, 6)) continue;
                    blockedByEnemyBlade = true;

                    if (enemy.bladeClashCooldown <= 0) {
                        enemy.knives--;
                        enemy.bladeClashCooldown = 0.48;
                        knife.clashStrength--;
                        knife.hitCooldowns.set(enemy, 0.48);
                        createParticles(enemyKnifeX, enemyKnifeY, 9, "#c98aff");
                        playSfx("clash");
                        showCombatText(enemyKnifeX, enemyKnifeY - 15, "CLASH", "#d7b5ff", 12);
                        screenShake = Math.max(screenShake, 1.3);

                        if (knife.clashStrength <= 0) {
                            knife.broken = true;
                            createParticles(knife.x, knife.y, 14, player.bladeColor || "#55f1e2");
                            showCombatText(knife.x, knife.y - 22, "BLADE SHATTERED", "#ff9a9a", 11);
                        } else {
                            showCombatText(knife.x, knife.y - 22, `${knife.clashStrength} GUARD LEFT`, "#9df3eb", 10);
                        }
                    }
                    break;
                }
            }

            if (blockedByEnemyBlade || knife.broken) continue;
            if (distanceToSegment(enemy.x, enemy.y, startX, startY, endX, endY) < enemy.radius + 4) {
                dealRawDamage(enemy, knife.damage);
                knife.hitCooldowns.set(enemy, 0.34);
                createParticles(enemy.x, enemy.y, 8, enemy.spriteType === "robot" ? "#ffc766" : "#ff5687");
                playSfx("hit");
                screenShake = Math.max(screenShake, 0.7);
            }
        }
    }

    knives = knives.filter(knife => !knife.broken);
    enemies = enemies.filter(enemy => enemy.health > 0);
    for (const knife of knives) {
        for (const enemy of knife.hitCooldowns.keys()) {
            if (!enemies.includes(enemy)) knife.hitCooldowns.delete(enemy);
        }
    }
}

// enemy ka update kaise hoga

function updateEnemies(dt) {
    for (const enemy of enemies) {
        if (state !== "playing") return;
        if (enemy.health <= 0) continue;
        enemy.bladeClashCooldown = Math.max(0, (enemy.bladeClashCooldown || 0) - dt);

        if (enemy.tier === 2) {
            enemy.knifeAngle += dt * 2;
        }

        if (enemy.boss) {
            // Arena floors have no blockers. Treat the player as visible only inside this finite sight range.
            const bossCanSeePlayer = distance(enemy, player) <= enemy.sightRange;
            if (bossCanSeePlayer) {
                enemy.bossAttackTimer -= dt;
                if (enemy.bossAttackTimer <= 0) {
                    const aimAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
                    const attackBase = { timer: 0.95, life: 0, exploded: false };
                    if (enemy.bossPattern === "fan") {
                        bossAttacks.push({ ...attackBase, type: "knifeFan", x: enemy.x, y: enemy.y, angle: aimAngle, timer: 0.65 });
                    } else if (enemy.bossPattern === "sweep") {
                        const length = Math.min(340, distance(enemy, player) + 60);
                        bossAttacks.push({
                            ...attackBase,
                            type: "sweep",
                            startX: enemy.x,
                            startY: enemy.y,
                            endX: enemy.x + Math.cos(aimAngle) * length,
                            endY: enemy.y + Math.sin(aimAngle) * length,
                            width: 24
                        });
                    } else {
                        bossAttacks.push({
                            ...attackBase,
                            type: "circle",
                            x: player.x,
                            y: player.y,
                            radius: 56
                        });
                    }
                    enemy.bossAttackTimer = enemy.bossPattern === "sweep" ? 3.6 : enemy.bossPattern === "fan" ? 3.1 : 2.8;
                }
            } else {
                enemy.bossAttackTimer = Math.max(enemy.bossAttackTimer, 0.6);
            }
        }

        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;

        enemy.x += (dx / length) * enemy.speed * dt;
        enemy.y += (dy / length) * enemy.speed * dt;

        let touchingEnemyBlade = false;

        if (enemy.tier === 2) {
            for (let i = 0; i < enemy.knives; i++) {
                const angle = enemy.knifeAngle + (Math.PI * 2 * i) / enemy.knives;
                
                const orbitRadius = enemy.radius +18;
                const knifeX = enemy.x + Math.cos(angle) * orbitRadius;
                const knifeY = enemy.y + Math.sin(angle) * orbitRadius;
                const bladeAngle = angle + Math.PI / 1.75;

                const startX = knifeX + Math.sin(bladeAngle)*11;
                const startY = knifeY - Math.cos(bladeAngle)*11;
                const endX = knifeX - Math.sin(bladeAngle)*11;
                const endY = knifeY + Math.cos(bladeAngle)*11;

                if (
                    distanceToSegment(
                        player.x,
                        player.y,
                        startX,
                        startY,
                        endX,
                        endY,
                    ) < player.radius + 3
                ) {
                    touchingEnemyBlade = true;
                    break;
                }
            }
        }

        if (
            touchingEnemyBlade ||
            distance(player, enemy) < player.radius + enemy.radius
        ) {
            damagePlayer(enemy.boss ? 10 : enemy.variant === "brute" ? 7 : 5);
            if (state !== "playing") return;
        }
    }
}


function updateParticles(dt) {
    for (const particle of particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;

        particle.vx *= Math.max(0, 1 -2 * dt);
        particle.vy *= Math.max(0, 1-2 * dt);

        particle.life -= dt;
    }
    particles = particles.filter(particle => particle.life > 0);
    for (const text of combatTexts) {
        text.y -= 28 * dt;
        text.life -= dt;
    }
    combatTexts = combatTexts.filter(text => text.life > 0);
}

// hud ki bari

function updateHUD() {
    healthValue.textContent = Math.ceil(player.health);

    healthFill.style.width = 
    `${(player.health / player.maxHealth) * 100}%`;

    healthFill.style.background = 
    player.health <= 30 ? "#ff5687" : "#55f1e2";

    knifeCount.textContent = knives.length;
    survivalTime.textContent = formatTime(elapsed);
    killCount.textContent = kills;
    waveCount.textContent = currentWave;
    const activeBuffs = [];
    if (player.spinBoost > 0) activeBuffs.push(`BLADE FRENZY · ${Math.ceil(player.spinBoost)}s`);
    if (killStreak >= 2 && killStreakTimer > 0) activeBuffs.push(`STREAK x${killStreak} · ${Math.ceil(killStreakTimer)}s`);
    buffStatus.textContent = activeBuffs.join(" · ");
    buffStatus.classList.toggle("active", activeBuffs.length > 0);
    specialAttackButton.querySelector("span").textContent = specialCooldown > 0
        ? `${specialCooldown.toFixed(1)}s`
        : "Q · READY";
    specialAttackButton.classList.toggle("ready", specialCooldown <= 0);
    runLevelLabel.textContent = `LEVEL ${runLevel}`;
    runXpFill.style.width = `${Math.min(100, (runXP / xpForNextLevel) * 100)}%`;
    chargeAttackButton.querySelector("span").textContent = chargeHeld
        ? `${Math.floor(chargeProgress * 100)}%`
        : "E · HOLD";

    const boss = enemies.find(enemy => enemy.boss && enemy.health > 0);
    bossHealth.classList.toggle("hidden", !boss);
    if (boss) {
        const bossPercent = Math.max(0, boss.health / boss.maxHealth);
        bossHealthFill.style.width = `${bossPercent * 100}%`;
        bossHealthValue.textContent = `${Math.ceil(bossPercent * 100)}%`;
        bossHealth.querySelector(".boss-health-title span").textContent = boss.variant;
    }

    const staminaPercent = Math.max(
        0,
        Math.min(1, player.stamina / player.maxStamina)
    );

    staminaFill.style.strokeDashoffset = `${64 * ( 1 - staminaPercent)}`;

    const staminaScreenX = (player.x - cameraX) * cameraZoom;
    const staminaScreenY = (player.y - cameraY) * cameraZoom;

    const staminaOffset = 12 + 42 + 12 ;

    staminaDisplay.style.left = `${staminaScreenX + staminaOffset * cameraZoom}px`;
    staminaDisplay.style.top = `${staminaScreenY -30 * cameraZoom}px`;

    const showStamina = 
    player.isSprinting ||
    player.sprintLocked ||
    player.stamina < player.maxStamina;

    staminaDisplay.classList.toggle("visible", showStamina);
}

// game update

function update(dt) {
    if (state !== "playing") return;

    elapsed += dt;
    if (killStreakTimer > 0) {
        killStreakTimer = Math.max(0, killStreakTimer - dt);
        if (killStreakTimer === 0) killStreak = 0;
    }
    const nextWave = Math.floor(elapsed / 30) + 1;
    if (nextWave > currentWave) {
        currentWave = nextWave;
        showToast(`WAVE ${currentWave} · THE SWARM GROWS`);
        playSfx("wave");
        if (currentWave >= 4 && (currentWave - 1) % 3 === 0 && bossWaveNumber < currentWave) {
            bossWaveNumber = currentWave;
            spawnBoss();
        }
    }
    spawnTimer -= dt;

    if (spawnTimer <=0) {
        spawnEnemy();
        spawnTimer = Math.max(1.7, 2.7 - (currentWave - 1) * 0.045);
    }

bladePickupSpawnTimer -= dt;

if (bladePickupSpawnTimer <= 0) {
    spawnBladePickup();
    bladePickupSpawnTimer = random(1, 3);
}
    
    updateBladePickups(dt);
    updatePlayer(dt);
    updateCamera();
    screenShake = Math.max(0, screenShake - dt * 34);
    updateProjectiles(dt);
    if (state !== "playing") return;
    updateKnives(dt);
    if (state !== "playing") return;
    updateEnemies(dt);
    if (state !== "playing") return;
    enemies = enemies.filter(enemy => enemy.health > 0);
    updateParticles(dt);
    updateMedKits(dt);
    updatePowerups(dt);
    updateHUD();
} 

// Arena

function drawArena() {
    ctx.fillStyle = "#0a1020";
    ctx.fillRect(0, 0, worldWidth, worldHeight);

    if (
        !arenaPattern &&
        arenaBackground.complete &&
        arenaBackground.naturalWidth > 0
    ) {
        arenaPattern = ctx.createPattern(arenaBackground, "repeat");
    }

    if (arenaPattern) {
        ctx.fillStyle = arenaPattern;
        ctx.fillRect(0, 0, worldWidth, worldHeight);
    }

    ctx.strokeStyle = "#55f1e2";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, worldWidth, worldHeight);
}


//draw player knifes and enemies 

function drawPlayer() {
    if (!player) return;
    ctx.save();

    const playerColor = player.bladeColor || KITS[selectedStyle].color;
    const spriteSize = player.radius * 2.8;
    ctx.shadowColor = playerColor;
    ctx.shadowBlur = 26;
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = playerColor;
    ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius + 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 12;
    if (SPRITES.player.complete && SPRITES.player.naturalWidth > 0) {
        ctx.drawImage(SPRITES.player, player.x - spriteSize / 2, player.y - spriteSize / 2, spriteSize, spriteSize);
    } else {
        ctx.fillStyle = playerColor;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    if (chargeHeld) {
        ctx.strokeStyle = `rgba(255, 199, 102, ${0.35 + chargeProgress * 0.65})`;
        ctx.lineWidth = 2 + chargeProgress * 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius + 15 + chargeProgress * 12, 0, Math.PI * 2 * chargeProgress);
        ctx.stroke();
    }

    ctx.restore();
}

function drawKnifeSprite(x, y, angle, size, glow = "#55f1e2", style = "standard") {
    ctx.save();
    ctx.translate(x, y);
    // The downloaded dagger artwork points diagonally up-right in its source image.
    ctx.rotate(angle + Math.PI / 4);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 13;
    if (style === "heavy") {
        ctx.fillStyle = "#eafaff";
        ctx.beginPath();
        ctx.moveTo(size * 0.5, 0);
        ctx.lineTo(size * 0.18, -size * 0.16);
        ctx.lineTo(-size * 0.18, -size * 0.16);
        ctx.lineTo(-size * 0.3, -size * 0.32);
        ctx.lineTo(-size * 0.47, -size * 0.3);
        ctx.lineTo(-size * 0.36, -size * 0.07);
        ctx.lineTo(-size * 0.48, 0);
        ctx.lineTo(-size * 0.36, size * 0.07);
        ctx.lineTo(-size * 0.47, size * 0.3);
        ctx.lineTo(-size * 0.3, size * 0.32);
        ctx.lineTo(-size * 0.18, size * 0.16);
        ctx.lineTo(size * 0.18, size * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#9c643a";
        ctx.fillRect(-size * 0.34, -size * 0.07, size * 0.16, size * 0.14);
    } else if (SPRITES.knife.complete && SPRITES.knife.naturalWidth > 0) {
        ctx.drawImage(SPRITES.knife, -size / 2, -size / 2, size, size);
    } else {
        ctx.fillStyle = "#eafaff";
        ctx.beginPath();
        ctx.moveTo(size / 2, 0);
        ctx.lineTo(-size / 2, -size / 5);
        ctx.lineTo(-size / 2, size / 5);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

function drawKnives() {
    for (const knife of knives) {
        const size = player.bladeStyle === "heavy" ? 40 : 34;
        const guardGlow = knife.clashStrength <= 1
            ? "#ff8179"
            : knife.clashStrength === 2
                ? "#ffd166"
                : player.bladeColor || KITS[selectedStyle].color;
        drawKnifeSprite(knife.x, knife.y, knife.angle, size, guardGlow, player.bladeStyle);
    }
}

function drawEnemies(){
    for (const enemy of enemies) {
        ctx.save();

        const isTier2 = enemy.tier === 2;
        const isBoss = enemy.boss;
        const bossColors = { BREACHER: "#ff5687", ARTILLERY: "#ffc766", REAPER: "#b78aff" };
        const enemyColor = isBoss ? bossColors[enemy.variant] || "#ff5687" : isTier2 ? "#c98aff" : enemy.spriteType === "robot" ? "#ffc766" : "#ff789e";
        const spriteSize = isBoss ? 66 : isTier2 ? 48 : enemy.variant === "brute" ? 44 : 36;
        const enemySprite = enemy.spriteType === "robot" ? SPRITES.robot : SPRITES.zombie;

        ctx.shadowColor = enemyColor;
        ctx.shadowBlur = isBoss ? 28 : isTier2 ? 20 : 14;
        ctx.globalAlpha = isBoss ? 0.28 : 0.16;
        ctx.fillStyle = enemyColor;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, spriteSize * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (enemySprite.complete && enemySprite.naturalWidth > 0) {
            ctx.drawImage(enemySprite, enemy.x - spriteSize / 2, enemy.y - spriteSize / 2, spriteSize, spriteSize);
        }

        const healthWidth = spriteSize * 0.82;
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(5, 8, 16, 0.8)";
        ctx.fillRect(enemy.x - healthWidth / 2, enemy.y - spriteSize / 2 - 7, healthWidth, 4);
        ctx.fillStyle = enemyColor;
        ctx.fillRect(
            enemy.x - healthWidth / 2,
            enemy.y - spriteSize / 2 - 7,
            healthWidth * Math.max(0, enemy.health / enemy.maxHealth),
            4
        );

        if (isBoss) {
            ctx.fillStyle = "#ffb8cb";
            ctx.font = "900 10px 'DM Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText(enemy.variant, enemy.x, enemy.y - spriteSize / 2 - 13);
        }

        if (isTier2) {
           for (let i = 0; i < enemy.knives; i++) {
            const angle =
            enemy.knifeAngle + (Math.PI * 2 * i) / enemy.knives;

            const orbitRadius = enemy.radius + 18;
            const knifeX = enemy.x + Math.cos(angle) * orbitRadius;
            const knifeY = enemy.y + Math.sin(angle) *  orbitRadius;

            drawKnifeSprite(knifeX, knifeY, angle, 25, "#c98aff");
           }
        }
        
        ctx.restore();
    }
}

function drawParticles() {

    for (const particle of particles) {   
    ctx.globalAlpha = Math.max(
        0,
        particle.life / particle.maxLife
    );

    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, 3, 3);
}

ctx.globalAlpha = 1;
}

// main animation loop

function drawMedKits() {
    for (const medKit of medkits) {
        const pulseSize = 1 + Math.sin(medKit.pulse * 4) * 0.08;

        ctx.save();
        ctx.translate(medKit.x, medKit.y);
        ctx.scale(pulseSize, pulseSize);

        ctx.shadowColor = "#71ff9b"
        ctx.shadowBlur = 14;

        ctx.fillStyle = "#123322";
        ctx.fillRect(-11, -11, 22, 22);

        ctx.strokeStyle = "#71ff9b";
        ctx.lineWidth = 2;
        ctx.strokeRect(-11, -11, 22, 22);

        ctx.fillStyle = "#71ff9b";
        ctx.fillRect(-3, -8, 6, 16);
        ctx.fillRect(-8, -3, 16, 6);

        ctx.restore();
    }
}

function drawBladePickups() {
    for (const blade of bladePickups) {
        ctx.save();
        ctx.translate(blade.x, blade.y);

        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI*2);
        ctx.fillStyle = "rgba(255, 209, 102, 0.15)";
        ctx.fill();

        ctx.shadowColor = "#ffd166";
        ctx.shadowBlur = 16;
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.restore();
        drawKnifeSprite(blade.x, blade.y, blade.angle, 31, "#ffc766");
    }
}

function drawPowerups() {
    for (const powerup of powerups) {
        const pulse = 1 + Math.sin(powerup.pulse * 6) * 0.12;
        ctx.save();
        ctx.translate(powerup.x, powerup.y);
        ctx.scale(pulse, pulse);
        ctx.shadowColor = "#ffc766";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#ffc766";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#3a2508";
        ctx.font = "bold 15px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✦", 0, 1);
        ctx.restore();
    }
}

function drawProjectiles() {
    for (const projectile of projectiles) {
        const angle = Math.atan2(projectile.vy, projectile.vx);
        const charged = projectile.charged;
        const length = projectile.special ? 58 : charged ? 45 : 34;
        ctx.save();
        ctx.translate(projectile.x, projectile.y);
        ctx.rotate(angle);
        ctx.shadowColor = projectile.color;
        ctx.shadowBlur = projectile.special ? 24 : charged ? 20 : 14;
        ctx.globalAlpha = projectile.special ? 0.9 : 0.62;
        const trail = ctx.createLinearGradient(-length * 1.65, 0, 0, 0);
        trail.addColorStop(0, "rgba(255,255,255,0)");
        trail.addColorStop(1, projectile.color);
        ctx.strokeStyle = trail;
        ctx.lineWidth = projectile.special ? 7 : charged ? 6 : 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-length * 1.65, 0);
        ctx.lineTo(-length * 0.1, 0);
        ctx.stroke();
        ctx.restore();

        drawKnifeSprite(
            projectile.x,
            projectile.y,
            angle + projectile.spin,
            projectile.special ? 47 : charged ? 43 : 36,
            projectile.color,
            projectile.bladeStyle
        );

        if (projectile.special && projectile.bounces < player.ricochetBounces) {
            ctx.save();
            ctx.globalAlpha = 0.65;
            ctx.strokeStyle = "#ffc766";
            ctx.shadowColor = "#ffc766";
            ctx.shadowBlur = 18;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(projectile.x, projectile.y, 16 + Math.sin(performance.now() / 60) * 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }
}

function drawSkillEffects() {
    for (const effect of skillEffects) {
        const progress = 1 - effect.life / effect.maxLife;
        const eased = 1 - (1 - progress) * (1 - progress);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (effect.life / effect.maxLife) * 0.85);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 5 - progress * 3;
        ctx.shadowColor = effect.color;
        ctx.shadowBlur = 26;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * (0.12 + eased * 0.88), 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha *= 0.32;
        ctx.fillStyle = effect.color;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, Math.max(2, effect.radius * (1 - progress) * 0.42), 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = Math.max(0, (effect.life / effect.maxLife) * 0.7);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * Math.max(0.08, eased - 0.2), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    ctx.globalAlpha = 1;
}

function drawCombatTexts() {
    for (const text of combatTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, text.life / (text.maxLife * 0.35));
        ctx.fillStyle = text.color;
        ctx.shadowColor = text.color;
        ctx.shadowBlur = 12;
        ctx.font = `900 ${text.size}px "Barlow Condensed", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text.text, text.x, text.y);
        ctx.restore();
    }
}

function drawBossAttacks() {
    for (const attack of bossAttacks) {
        ctx.save();
        const warningAlpha = 0.22 + Math.sin(performance.now() / 90) * 0.1;
        if (attack.type === "knife") {
            drawKnifeSprite(attack.x, attack.y, attack.angle, 18, "#ff9cb6");
        } else if (attack.type === "knifeFan") {
            ctx.globalAlpha = warningAlpha;
            ctx.strokeStyle = "#ff789e";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(attack.x, attack.y);
            ctx.arc(attack.x, attack.y, 200, attack.angle - 0.72, attack.angle + 0.72);
            ctx.closePath();
            ctx.stroke();
        } else if (!attack.exploded) {
            ctx.globalAlpha = warningAlpha;
            ctx.fillStyle = "#ff5687";
            ctx.strokeStyle = "#ffd07a";
            ctx.lineWidth = 2;
            if (attack.type === "sweep") {
                ctx.setLineDash([12, 8]);
                ctx.lineWidth = attack.width * 2;
                ctx.beginPath();
                ctx.moveTo(attack.startX, attack.startY);
                ctx.lineTo(attack.endX, attack.endY);
                ctx.stroke();
                ctx.setLineDash([]);
            } else {
                ctx.beginPath();
                ctx.arc(attack.x, attack.y, attack.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        } else {
            ctx.globalAlpha = Math.max(0, attack.life / 0.22);
            ctx.fillStyle = "#ff5687";
            if (attack.type === "sweep") {
                ctx.lineWidth = attack.width * 2;
                ctx.beginPath();
                ctx.moveTo(attack.startX, attack.startY);
                ctx.lineTo(attack.endX, attack.endY);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.arc(attack.x, attack.y, attack.radius, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
    ctx.globalAlpha = 1;
}

function drawAimMark() {
    if (!player || state !== "playing") return;
    const aim = getAimWorld();
    ctx.save();
    ctx.strokeStyle = KITS[selectedStyle].color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 7, 0, Math.PI * 2);
    ctx.moveTo(aim.x - 11, aim.y);
    ctx.lineTo(aim.x - 5, aim.y);
    ctx.moveTo(aim.x + 5, aim.y);
    ctx.lineTo(aim.x + 11, aim.y);
    ctx.moveTo(aim.x, aim.y - 11);
    ctx.lineTo(aim.x, aim.y - 5);
    ctx.moveTo(aim.x, aim.y + 5);
    ctx.lineTo(aim.x, aim.y + 11);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
}

function drawMiniMap() {
    if (!player || state === "menu" || state === "paused" || state === "gameover") {
        miniMap.classList.add("hidden");
        return;
    }
    miniMap.classList.remove("hidden");
    const mapWidth = miniMap.width;
    const mapHeight = miniMap.height;
    miniMapCtx.clearRect(0, 0, mapWidth, mapHeight);
    miniMapCtx.fillStyle = "rgba(5, 10, 20, 0.72)";
    miniMapCtx.fillRect(0, 0, mapWidth, mapHeight);

    const scaleX = mapWidth / worldWidth;
    const scaleY = mapHeight / worldHeight;
    for (const enemy of enemies) {
        miniMapCtx.fillStyle = enemy.boss ? "#ff5687" : enemy.tier === 2 ? "#c98aff" : "rgba(255,150,170,.72)";
        miniMapCtx.beginPath();
        miniMapCtx.arc(enemy.x * scaleX, enemy.y * scaleY, enemy.boss ? 3.6 : 2, 0, Math.PI * 2);
        miniMapCtx.fill();
    }
    for (const pickup of bladePickups) {
        miniMapCtx.fillStyle = "#55f1e2";
        miniMapCtx.fillRect(pickup.x * scaleX - 1, pickup.y * scaleY - 1, 2, 2);
    }
    miniMapCtx.fillStyle = "#ffffff";
    miniMapCtx.shadowColor = "#55f1e2";
    miniMapCtx.shadowBlur = 8;
    miniMapCtx.beginPath();
    miniMapCtx.arc(player.x * scaleX, player.y * scaleY, 3.5, 0, Math.PI * 2);
    miniMapCtx.fill();
    miniMapCtx.shadowBlur = 0;
}

function render() {
    ctx.save();
    ctx.scale(cameraZoom, cameraZoom);
    const shakeX = screenShake > 0 ? random(-screenShake, screenShake) : 0;
    const shakeY = screenShake > 0 ? random(-screenShake, screenShake) : 0;
    ctx.translate(-cameraX + shakeX, -cameraY + shakeY);

    drawArena();
    
    if (player) {
        drawBossAttacks();
        drawKnives();
        drawProjectiles();
        drawSkillEffects();
        drawCombatTexts();
        drawEnemies();
        drawParticles();
        drawPlayer();
        drawAimMark();
    }
    drawMedKits();
    drawBladePickups();
    drawPowerups();
    ctx.restore();
    drawMiniMap();
}

function gameloop(timestamp) {
    const dt = Math.min((timestamp - lastFrame) / 1000, 0.033);

    lastFrame = timestamp;
    update(dt);
    render();

    requestAnimationFrame(gameloop);
}

lastFrame = performance.now();
startCloudServices();
requestAnimationFrame(gameloop);
