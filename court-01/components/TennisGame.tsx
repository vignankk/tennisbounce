"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";

type Mode = "cpu" | "local";
type Phase = "menu" | "playing" | "point" | "finished";
type Player = { x: number; z: number; vx: number; vz: number; score: number; games: number; sets: number; color: string };
type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; active: boolean; hitter: number; bounce: number };

const COURT_W = 10.97, COURT_L = 23.77, BASE = COURT_L / 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const scoreText = (n: number) => ["0", "15", "30", "40"][Math.min(n, 3)] ?? "AD";

export default function TennisGame() {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; ball: THREE.Mesh; p1: THREE.Group; p2: THREE.Group; court: THREE.Group } | null>(null);
  const state = useRef<any>(null);
  const keys = useRef<Record<string, boolean>>({});
  const [mode, setMode] = useState<Mode>("cpu");
  const [phase, setPhase] = useState<Phase>("menu");
  const [message, setMessage] = useState("READY TO PLAY?");
  const [score, setScore] = useState({ a: 0, b: 0, ga: 0, gb: 0, sa: 0, sb: 0 });
  const [serve, setServe] = useState(0);
  const [muted, setMuted] = useState(false);
  const [help, setHelp] = useState(false);
  const [winner, setWinner] = useState("");

  const playPoint = useCallback(() => {
    const s = state.current;
    if (!s) return;
    s.ball = { x: (Math.random() - .5) * 1.4, y: 1.15, z: s.server === 0 ? 8.8 : -8.8, vx: (Math.random() - .5) * 2, vy: 5.4, vz: s.server === 0 ? -9.8 : 9.8, active: true, hitter: s.server, bounce: 0 };
    s.phase = "playing";
    setPhase("playing");
    setMessage("PLAY");
  }, []);

  const start = (m: Mode) => {
    setMode(m);
    state.current = {
      players: [
        { x: 0, z: 8.5, vx: 0, vz: 0, score: 0, games: 0, sets: 0, color: "#d7f36a" },
        { x: 0, z: -8.5, vx: 0, vz: 0, score: 0, games: 0, sets: 0, color: "#f3f5f1" }
      ],
      ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, active: false, hitter: 0, bounce: 0 },
      server: 0, phase: "point", last: 0, m, points: 0
    };
    setScore({ a: 0, b: 0, ga: 0, gb: 0, sa: 0, sb: 0 });
    setWinner("");
    setMessage("FIRST SERVE");
    setPhase("point");
  };

  const award = (who: number) => {
    const s = state.current;
    if (!s || s.phase === "finished") return;
    const p = s.players[who], other = s.players[1 - who];
    p.score++;
    s.points++;
    let gameWon = false;
    if (p.score >= 4 && p.score - other.score >= 2) {
      p.games++; p.score = 0; other.score = 0; gameWon = true;
      if (p.games >= 6 && p.games - other.games >= 2) {
        p.sets++; p.games = 0; other.games = 0;
        if (p.sets >= 1) {
          s.phase = "finished"; setPhase("finished"); setWinner(who === 0 ? "PLAYER 1" : (s.m === "cpu" ? "COURT 01 AI" : "PLAYER 2"));
        }
      }
    }
    s.server = 1 - s.server;
    s.ball.active = false;
    s.phase = "point";
    setPhase("point");
    setMessage(gameWon ? "GAME!" : "POINT!");
    setScore({ a: p.score, b: other.score, ga: s.players[0].games, gb: s.players[1].games, sa: s.players[0].sets, sb: s.players[1].sets });
  };

  useEffect(() => {
    if (!host.current) return;
    const mount = host.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#102a35");
    scene.fog = new THREE.Fog("#102a35", 30, 65);
    const camera = new THREE.PerspectiveCamera(47, mount.clientWidth / mount.clientHeight, .1, 100);
    camera.position.set(0, 15.8, 25.8);
    camera.lookAt(0, 0, -1.4);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xd9f5ff, 0x17313a, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.7);
    sun.position.set(-8, 20, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const court = new THREE.Group(); scene.add(court);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: "#153c42", roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.12; ground.receiveShadow = true; court.add(ground);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(COURT_W + 5.2, .22, COURT_L + 5.2), new THREE.MeshStandardMaterial({ color: "#183b49", roughness: .9 }));
    slab.position.y = -.01; slab.receiveShadow = true; court.add(slab);
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(COURT_W + 4.8, COURT_L + 4.8), new THREE.MeshStandardMaterial({ color: "#287a9a", roughness: .88 }));
    surface.rotation.x = -Math.PI / 2; surface.position.y = .115; surface.receiveShadow = true; court.add(surface);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(COURT_W, COURT_L), new THREE.MeshStandardMaterial({ color: "#236d91", roughness: .82 }));
    inner.rotation.x = -Math.PI / 2; inner.position.y = .125; court.add(inner);

    const lineMat = new THREE.MeshBasicMaterial({ color: "#f5f5ed" });
    const line = (w: number, h: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, .018, h), lineMat);
      mesh.position.set(x, .145, z); court.add(mesh);
    };
    line(COURT_W, .09, 0, -BASE); line(COURT_W, .09, 0, BASE);
    line(.09, COURT_L, -COURT_W / 2, 0); line(.09, COURT_L, COURT_W / 2, 0);
    line(.07, COURT_L, 0, 0);
    line(COURT_W, .07, 0, 0);
    line(.07, COURT_L * .5, -COURT_W / 4, 0); line(.07, COURT_L * .5, COURT_W / 4, 0);
    line(COURT_W, .07, 0, -6.4); line(COURT_W, .07, 0, 6.4);
    line(COURT_W / 2, .07, 0, 0);

    const netMat = new THREE.MeshStandardMaterial({ color: "#18262c", roughness: .9 });
    const net = new THREE.Mesh(new THREE.BoxGeometry(COURT_W + .15, .88, .055), netMat);
    net.position.set(0, .57, 0); court.add(net);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(COURT_W + .25, .09, .09), new THREE.MeshStandardMaterial({ color: "#f4f3e9" }));
    tape.position.set(0, 1.02, 0); court.add(tape);
    for (const x of [-COURT_W / 2 - .1, COURT_W / 2 + .1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.12, 12), new THREE.MeshStandardMaterial({ color: "#d8e3df" }));
      post.position.set(x, .56, 0); court.add(post);
    }

    const makePlayer = (color: string) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .65 });
      const skin = new THREE.MeshStandardMaterial({ color: "#bd8664", roughness: .8 });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .7, 4, 8), mat);
      torso.position.y = 1.15; torso.castShadow = true; g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.23, 16, 12), skin);
      head.position.y = 1.86; head.castShadow = true; g.add(head);
      const shorts = new THREE.Mesh(new THREE.CapsuleGeometry(.31, .2, 3, 8), new THREE.MeshStandardMaterial({ color: "#172d38" }));
      shorts.position.y = .59; g.add(shorts);
      const legMat = new THREE.MeshStandardMaterial({ color: "#e9ece4" });
      for (const x of [-.16, .16]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .42, 3, 6), legMat);
        leg.position.set(x, .22, 0); g.add(leg);
      }
      const racket = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .65, 8), new THREE.MeshStandardMaterial({ color: "#d4d8c9" }));
      handle.position.y = -.42; racket.add(handle);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(.31, .035, 8, 24), new THREE.MeshStandardMaterial({ color: "#d7f36a" }));
      hoop.position.y = .1; racket.add(hoop);
      const strings = new THREE.Mesh(new THREE.CircleGeometry(.27, 20), new THREE.MeshBasicMaterial({ color: "#e7eee0", side: THREE.DoubleSide, transparent: true, opacity: .65 }));
      strings.position.y = .1; racket.add(strings);
      racket.position.set(.48, 1.18, 0); racket.rotation.z = -.32; g.add(racket);
      g.userData.racket = racket;
      return g;
    };
    const p1 = makePlayer("#d7f36a"), p2 = makePlayer("#f0f2ed");
    p1.position.set(0, 0, 8.5); p2.position.set(0, 0, -8.5);
    scene.add(p1, p2);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.19, 20, 16), new THREE.MeshStandardMaterial({ color: "#d8f65c", emissive: "#61751c", emissiveIntensity: .22, roughness: .42 }));
    ball.castShadow = true; scene.add(ball);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.28, 20), new THREE.MeshBasicMaterial({ color: "#102a35", transparent: true, opacity: .35 }));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    sceneRef.current = { scene, camera, renderer, ball, p1, p2, court };

    let frame = 0, last = performance.now();
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, .035); last = now;
      const s = state.current;
      if (s && s.phase !== "finished") {
        const a = s.players[0], b = s.players[1];
        const move = (p: Player, id: number, speed: number) => {
          let dx = 0, dz = 0;
          if (id === 0 || s.m === "local") {
            const left = id === 0 ? "a" : "arrowleft", right = id === 0 ? "d" : "arrowright";
            const up = id === 0 ? "w" : "arrowup", down = id === 0 ? "s" : "arrowdown";
            dx = (keys.current[right] ? 1 : 0) - (keys.current[left] ? 1 : 0);
            dz = (keys.current[down] ? 1 : 0) - (keys.current[up] ? 1 : 0);
          } else {
            const ballTarget = s.ball.active ? s.ball.x : 0;
            dx = Math.abs(ballTarget - p.x) > .45 ? Math.sign(ballTarget - p.x) : (Math.sin(now / 850) * .25);
            dz = s.ball.active && s.ball.z < -1 ? Math.sign(s.ball.z + 7.4) * .25 : 0;
          }
          p.vx += dx * speed * dt * 5; p.vz += dz * speed * dt * 5;
          p.vx *= Math.pow(.0008, dt); p.vz *= Math.pow(.0008, dt);
          p.x = clamp(p.x + p.vx * dt, -4.8, 4.8);
          p.z = clamp(p.z + p.vz * dt, id === 0 ? 2.3 : -10.8, id === 0 ? 10.8 : -2.3);
        };
        move(a, 0, 8); move(b, 1, 7.3);
        p1.position.set(a.x, 0, a.z); p2.position.set(b.x, 0, b.z);
        if (s.ball.active) {
          const ball = s.ball;
          ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
          ball.vy -= 9.8 * dt;
          if (ball.y < .2) {
            ball.y = .2; ball.vy = Math.abs(ball.vy) * .64; ball.bounce++;
            if (ball.bounce >= 2) award(ball.z > 0 ? 1 : 0);
          }
          const target = ball.hitter === 0 ? a : b;
          const opponent = ball.hitter === 0 ? b : a;
          const near = Math.hypot(ball.x - opponent.x, ball.z - opponent.z) < 1.25 && ball.y < 2.6;
          if (near && (ball.hitter === 0 ? ball.z < 0 : ball.z > 0)) {
            ball.hitter = 1 - ball.hitter; ball.bounce = 0;
            ball.vx = clamp((ball.x - opponent.x) * 1.7 + (Math.random() - .5) * 2, -7, 7);
            ball.vy = 5.1 + Math.random() * 1.7;
            ball.vz = ball.hitter === 0 ? 10.5 : -10.5;
            const racket = (ball.hitter === 0 ? p1 : p2).userData.racket;
            racket.rotation.z = -.9;
            setTimeout(() => { if (racket) racket.rotation.z = -.32; }, 140);
          }
          if (Math.abs(ball.x) > COURT_W / 2 + 1 || Math.abs(ball.z) > BASE + 1.5) award(ball.z > 0 ? 1 : 0);
          if (ball.z > BASE + 1.5) award(1);
          if (ball.z < -BASE - 1.5) award(0);
          sceneRef.current!.ball.position.set(ball.x, ball.y, ball.z);
          shadow.position.set(ball.x, .155, ball.z);
          shadow.scale.setScalar(1 + ball.y * .08);
        }
      }
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);
    const resize = () => { if (!host.current) return; camera.aspect = host.current.clientWidth / host.current.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.current.clientWidth, host.current.clientHeight); };
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); renderer.dispose(); mount.removeChild(renderer.domElement); sceneRef.current = null; };
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
      keys.current[key] = true;
      if (key === " " || key === "enter") {
        if (state.current?.phase === "point") playPoint();
        else if (state.current?.phase === "playing") {
          const s = state.current, id = mode === "cpu" ? 0 : (key === "enter" ? 1 : 0);
          const p = s.players[id], ball = s.ball;
          if (Math.hypot(ball.x - p.x, ball.z - p.z) < 3.2 && ball.active) {
            ball.hitter = id; ball.bounce = 0; ball.vx = (ball.x - p.x) * 2.1 + (Math.random() - .5) * 2;
            ball.vy = 6.2; ball.vz = id === 0 ? -12 : 12;
          }
        }
      }
    };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [mode, playPoint]);

  const hit = (id: number) => {
    const s = state.current;
    if (!s) return;
    if (s.phase === "point") { playPoint(); return; }
    const p = s.players[id], ball = s.ball;
    if (ball.active && Math.hypot(ball.x - p.x, ball.z - p.z) < 4.2) {
      ball.hitter = id; ball.bounce = 0;
      ball.vx = clamp((ball.x - p.x) * 2.3 + (Math.random() - .5) * 2.4, -8, 8);
      ball.vy = 6.5; ball.vz = id === 0 ? -12.5 : 12.5;
    }
  };

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">C<span>·</span></span><span>COURT <b>01</b><small>THE TENNIS CLUB</small></span></a>
      <div className="top-meta"><span className="live-dot"/><span>WEB COURT / 001</span><span className="top-divider"/> <span>HARD COURT</span></div>
      <button className="icon-btn" onClick={() => setHelp(!help)} aria-label="How to play">?</button>
    </header>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span>01</span> THE COURT IS YOURS</div><h1>PLAY<br/><em>YOUR</em><br/>GAME<span className="lime">.</span></h1><p>A little pressure. A perfect shot.<br/>Find your rhythm on court.</p></div>
      <div className="game-panel">
        <div className="panel-top"><span>MATCH CENTRE</span><span className="panel-tag">3D / LIVE ENGINE</span></div>
        <div className="scoreboard">
          <div><small>PLAYER 01</small><strong>{score.sa ? score.sa + " SET" : score.ga}</strong><span>{score.a === 3 && score.b === 3 ? "DEUCE" : score.a > 3 ? "AD" : scoreText(score.a)}</span></div>
          <div className="score-mid"><span>VS</span><b>{score.ga} — {score.gb}</b><small>GAMES</small></div>
          <div className="right-score"><small>{mode === "cpu" ? "COURT 01 AI" : "PLAYER 02"}</small><strong>{score.sb ? score.sb + " SET" : score.gb}</strong><span>{score.b === 3 && score.a === 3 ? "DEUCE" : score.b > 3 ? "AD" : scoreText(score.b)}</span></div>
        </div>
        <div className="court-window"><div className="court-label"><span>COURT 01</span><span>NO. {String(1).padStart(2,"0")}</span></div><div ref={host} className="three-host"/>
          {phase === "menu" && <div className="overlay"><div className="overlay-kicker">WELCOME TO THE BASELINE</div><h2>READY<br/>WHEN YOU ARE.</h2><p>Choose your match and step onto court.</p><div className="mode-row"><button className="mode-card active" onClick={() => start("cpu")}><span>01 / SOLO</span><b>VS COMPUTER</b><small>TAKE ON THE AI</small><i>↗</i></button><button className="mode-card" onClick={() => start("local")}><span>02 / LOCAL</span><b>2 PLAYERS</b><small>SHARE THE KEYBOARD</small><i>↗</i></button></div></div>}
          {(phase === "point" || phase === "finished") && <div className="toast"><span>{phase === "finished" ? "MATCH COMPLETE" : "POINT UPDATE"}</span><b>{phase === "finished" ? `${winner} WINS` : message}</b><button onClick={() => phase === "finished" ? start(mode) : playPoint()}>{phase === "finished" ? "PLAY AGAIN ↗" : "NEXT POINT ↗"}</button></div>}
          {phase === "playing" && <div className="playing-hud"><span className="live-dot"/> MATCH IN PLAY <span>SPACE / HIT</span></div>}
        </div>
        <div className="panel-bottom"><span><i className="lime-dot"/> {phase === "playing" ? "MATCH IN PROGRESS" : phase === "finished" ? "FINAL RESULT" : "AWAITING PLAYERS"}</span><span>BEST OF 1 SET</span></div>
      </div>
    </section>
    <section className="controls-strip"><div className="control-heading"><span>THE CONTROLS</span><b>MOVE. POSITION. HIT.</b></div><div className="control-group"><span className="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><small>PLAYER 01 MOVE</small></div><div className="control-group"><span className="keys"><kbd>SPACE</kbd></span><small>HIT / SERVE</small></div><div className="control-group"><span className="keys"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd></span><small>PLAYER 02 MOVE</small></div><div className="control-group"><span className="keys"><kbd>ENTER</kbd></span><small>HIT / SERVE</small></div></section>
    <section className="mobile-controls"><div><span>PLAYER 01</span><small>Touch controls</small></div><div className="mobile-pad"><button onTouchStart={() => keys.current.w=true} onTouchEnd={() => keys.current.w=false}>↑</button><div><button onTouchStart={() => keys.current.a=true} onTouchEnd={() => keys.current.a=false}>←</button><button onTouchStart={() => keys.current.s=true} onTouchEnd={() => keys.current.s=false}>↓</button><button onTouchStart={() => keys.current.d=true} onTouchEnd={() => keys.current.d=false}>→</button></div></div><button className="hit-button" onClick={() => hit(0)}>HIT <span>↗</span></button></section>
    {help && <div className="help-modal"><div className="help-card"><button className="close" onClick={() => setHelp(false)}>×</button><span className="eyebrow">COURT 01 / FIELD GUIDE</span><h2>HOW TO PLAY</h2><p>Move your player to get close to the ball, then hit when it enters your reach. Keep the ball inside the court and make your opponent miss.</p><div className="help-line"><b>PLAYER 01</b><span>W A S D + SPACE</span></div><div className="help-line"><b>PLAYER 02</b><span>ARROW KEYS + ENTER</span></div><div className="help-line"><b>MOBILE</b><span>ON-SCREEN PAD + HIT</span></div><button className="primary-btn" onClick={() => setHelp(false)}>GOT IT ↗</button></div></div>}
    <footer><span>COURT 01 © 2026</span><span>BUILT FOR THE LOVE OF THE GAME</span><span>PLAY FAIR. PLAY BOLD.</span></footer>
  </main>;
}
