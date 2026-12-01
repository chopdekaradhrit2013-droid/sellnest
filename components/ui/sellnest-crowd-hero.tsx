"use client";

/* Signal-led SellNest storefront hero: shoppers walk past, a buying intent
   signal pops over a shopper, a checkout/WhatsApp prompt is composed, an order
   link launches along a purple arc from the SellNest owl beacon, and the paid
   UPI/WhatsApp order comes back. */
import React, { useEffect, useRef, useState } from "react";
import { animate, stagger } from "motion";
import { ArrowRight, CheckCircle2, Eye } from "lucide-react";

/* Open Peeps (CC0) crowd illustrations */
const ASSET = (id: string) =>
  `https://wbarljqnwyapytycfglm.supabase.co/storage/v1/object/public/canvas_assets/c5b084d7-d978-4942-8775-19c92226e9c1/${id}.svg`;

const PEEPS = [
  "381d6479-f5b5-49ca-82f3-474c87c62996",
  "9df39fca-20db-4273-bf7e-488d04a13321",
  "3c8ee64a-67b3-4a2c-84d5-c665c725e7c5",
  "3ccafa92-f479-4885-a6fb-0af92993b7f6",
  "735686b6-9bd5-4ab1-9fe6-59c50b5e2eb0",
  "3f775475-8920-4f55-b7c1-16bf192a0b1f",
  "b56ceaf5-7fb3-40a2-bb1a-d41c547c71ca",
  "4bd0452d-b321-4488-b57a-0c52dc73ceb1",
  "5d3553c5-a46f-4238-bcb5-02ff60b0f907",
  "6669baf9-e6d8-476b-abd4-e3d52517aee8",
  "2a2fffcb-9e4e-4610-a2ec-c2c334e29001",
  "742a5c0b-c77f-4ab3-96eb-dbca387f5ff8",
  "da0b3073-d6fd-46d2-a1f6-747fbfedf2b1",
  "d9738cd5-9685-47c4-9eab-e004c4d83776",
  "706557e0-8408-4b07-bcab-2968cf4c493e",
  "45a054f3-181d-4746-983d-12be5078e2f0",
  "38ab3806-883c-4868-9198-a1db96941d06",
  "6a165ed6-e6e5-4695-9aff-bd2cd51c4b1e",
  "c5d7e55b-3899-4297-8632-a5f6a186ac05",
  "25b3470e-e046-42f5-9b36-591d37e72d28",
].map(ASSET);

export type StorefrontSignal = {
  tag: string;
  tc: "caution" | "route" | "plain";
  signal: string;
  lab: string;
  line: string;
  rtag: string;
  rc: "caution" | "route" | "plain";
  reply: string;
};

const DEFAULT_SIGNALS: StorefrontSignal[] = [
  {
    tag: "IG Bio Tap",
    tc: "caution",
    signal: "Aanya viewed Belgian Truffle Cake (1kg) ×3",
    lab: "Storefront · Slot",
    line: "Eggless 1kg • Tomorrow 4–6 PM slot ready —",
    rtag: "Paid ₹1,200",
    rc: "route",
    reply: "Paid via UPI! Please confirm tomorrow 4 PM.",
  },
  {
    tag: "Link Click",
    tc: "route",
    signal: "Rohan opened sellnest.store/mayaceramics",
    lab: "Cart · Live",
    line: "2× Stoneware Mugs ready for WhatsApp checkout —",
    rtag: "Order #SN-842",
    rc: "route",
    reply: "Just sent the order on WhatsApp + screenshot!",
  },
  {
    tag: "Repeat Buyer",
    tc: "caution",
    signal: "Meera checked Weekend Sourdough Drop",
    lab: "Promo · FRESH10",
    line: "10% repeat maker discount applied to bag —",
    rtag: "Confirmed",
    rc: "plain",
    reply: "Ordered my Friday sourdough box!",
  },
  {
    tag: "Gift Order",
    tc: "caution",
    signal: "Kabir picked Bento Cake + Custom Note",
    lab: "Note · Saved",
    line: "“Happy Anniversary!” • Express slot locked —",
    rtag: "Paid ₹650",
    rc: "route",
    reply: "Done via GPay — super smooth checkout!",
  },
];

const CSS = `
.snch{--base:#FBFBFA;--c1:#D8B4FE;--c2:#A5B4FC;--c3:#FDE68A;--c4:#F3E8FF;--ac:124,58,237;--route2:#6D28D9;--tint:#F3E8FF;--rline:#DDD6FE;--route:rgb(var(--ac));--panel:#ffffff;--ink:#14141C;--ink2:#3F3D4B;--muted:#63616E}
.snch,.snch *{box-sizing:border-box}
.snch{position:relative;width:100%;min-height:920px;overflow:hidden;background:var(--base);color:var(--ink);font-family:"Plus Jakarta Sans",Inter,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;display:flex;flex-direction:column;justify-content:space-between;padding-top:96px}
.snch .bg{position:absolute;inset:0;overflow:hidden;background:var(--base);pointer-events:none}
.snch .bg i{position:absolute;border-radius:50%;filter:blur(90px);opacity:.32;will-change:transform}
.snch .b1{left:-12%;top:42%;width:56%;height:82%;background:var(--c1);animation:snch-d1 24s ease-in-out infinite alternate}
.snch .b2{left:24%;top:54%;width:52%;height:74%;background:var(--c2);animation:snch-d2 28s ease-in-out infinite alternate}
.snch .b3{right:-14%;top:38%;width:54%;height:86%;background:var(--c3);animation:snch-d3 26s ease-in-out infinite alternate}
.snch .b4{left:48%;top:48%;width:28%;height:38%;background:var(--c4);animation:snch-d2 20s ease-in-out infinite alternate-reverse}
.snch .dome{position:absolute;left:-28%;right:-28%;top:-54%;height:112%;border-radius:50%;background:radial-gradient(closest-side,#ffffff 64%,rgba(255,255,255,.88) 78%,rgba(255,255,255,0) 100%)}
.snch .grain{position:absolute;inset:0;width:100%;height:100%;opacity:.045}
@keyframes snch-d1{to{transform:translate(9%,-7%) scale(1.08)}}
@keyframes snch-d2{to{transform:translate(-8%,-5%) scale(1.1)}}
@keyframes snch-d3{to{transform:translate(-7%,6%) scale(1.06)}}
.snch .fx{position:absolute;z-index:3;left:0;top:0;width:100%;height:100%;pointer-events:none}
.snch .hero{position:relative;z-index:6;width:100%;max-width:1040px;margin:0 auto;padding:12px 20px 0;text-align:center}
.snch .kick{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.9);border:1px solid rgba(124,58,237,.18);box-shadow:0 4px 16px -6px rgba(124,58,237,.18);font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--route2);backdrop-filter:blur(8px)}
.snch .kick .dot{width:7px;height:7px;border-radius:50%;background:#10b981;box-shadow:0 0 0 4px rgba(16,185,129,.18)}
.snch h1{margin:20px 0 0;font-family:"Playfair Display","Source Serif 4",ui-serif,Georgia,serif;font-size:clamp(2.45rem,5.8vw,4.9rem);line-height:1.06;letter-spacing:-0.03em;font-weight:600;color:var(--ink)}
.snch h1 .w{display:inline-block}
.snch h1 em{font-style:italic;color:var(--route);font-weight:600}
.snch .ph{position:relative;display:inline-block}
.snch .ph::after{content:"";position:absolute;z-index:-1;left:-.05em;right:-.05em;bottom:.08em;height:.28em;border-radius:.1em;background:var(--rline);transform:scaleX(0);transform-origin:0 50%;opacity:0}
.snch .ph.hit::after{animation:snch-mark 1.8s cubic-bezier(.5,0,.2,1)}
.snch .ph.lit::after{transform:none;opacity:1}
@keyframes snch-mark{0%{transform:scaleX(0);opacity:1}28%{transform:scaleX(1);opacity:1}76%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}
.snch .lead{max-width:680px;margin:18px auto 0;font-size:clamp(0.95rem,1.5vw,1.125rem);line-height:1.65;color:var(--muted)}
.snch .stage{position:relative;z-index:5;width:100%;margin-top:26px;display:flex;flex-direction:column;align-items:center}
.snch .beacon-wrap{position:relative;z-index:6;display:flex;flex-direction:column;align-items:center}
.snch .beacon{position:relative;width:62px;height:62px}
.snch .btile{width:100%;height:100%;border-radius:18px;background:linear-gradient(135deg,#ffffff 0%,#f5f3ff 100%);display:grid;place-items:center;border:1.5px solid rgba(124,58,237,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 6px rgba(255,255,255,.72),0 0 0 7px rgba(var(--ac),.15),0 18px 34px -12px rgba(var(--ac),.55);overflow:hidden;padding:8px}
.snch .btile img{width:100%;height:100%;object-fit:contain;display:block}
.snch .compose{position:relative;z-index:7;height:38px;margin-top:10px;pointer-events:none;display:flex;align-items:center;justify-content:center}
.snch .cen{position:relative;width:max-content;max-width:92vw}
.snch .cbox{display:flex;align-items:center;gap:8px;height:32px;padding:0 13px 0 6px;border-radius:999px;background:rgba(255,255,255,.95);border:1px solid rgba(124,58,237,.16);box-shadow:0 14px 30px -14px rgba(30,20,60,.32);font-size:12.5px;white-space:nowrap;transform:scale(0);transform-origin:50% 0}
.snch .cbox .lab{height:20px;padding:0 9px;border-radius:999px;background:var(--tint);color:var(--route2);font:600 11px/20px ui-monospace,SFMono-Regular,Menlo,monospace}
.snch .cbox .txt{color:var(--ink);font-weight:500;overflow:hidden;text-overflow:ellipsis;max-width:260px}
.snch .caret{width:1.5px;height:14px;margin-left:-4px;background:var(--route);animation:snch-blink 1s steps(1) infinite}
@keyframes snch-blink{50%{opacity:0}}
.snch .crowd{position:relative;z-index:2;width:100%;height:330px;margin-top:4px;pointer-events:none}
.snch .pw{position:absolute;left:0}
.snch .pe{width:100%;height:100%;will-change:transform;transform-origin:50% 88%}
.snch .hp{position:relative;width:100%;height:100%}
.snch .pw img{display:block;width:100%;height:100%;transition:filter .45s,transform .5s cubic-bezier(.3,1.6,.5,1)}
.snch .ok{position:absolute;left:64%;top:8%;width:24px;height:24px;border-radius:50%;background:var(--route);box-shadow:0 0 0 2.5px #fff,0 6px 12px -4px rgba(var(--ac),.6);display:grid;place-items:center;transform:scale(0);transition:transform .45s cubic-bezier(.3,1.7,.5,1)}
.snch .ok svg{width:13px;height:13px}
.snch .pw.done .ok{transform:scale(1)}
.snch .tip{position:absolute;z-index:4;left:0;top:0;pointer-events:none;will-change:transform}
.snch .tip .cen{position:absolute;left:0;bottom:0;transform:translateX(-50%);width:max-content}
.snch .tbox{position:relative;display:flex;align-items:center;gap:8px;height:36px;padding:0 13px 0 7px;border-radius:12px;background:var(--panel);border:1px solid rgba(55,53,47,.09);box-shadow:0 18px 40px -16px rgba(30,20,60,.32),0 2px 6px -2px rgba(30,20,60,.1);font-size:12.5px;font-weight:600;white-space:nowrap;transform:scale(0);transform-origin:50% 100%;color:var(--ink)}
.snch .tbox::after{content:"";position:absolute;left:50%;bottom:-5px;width:9px;height:9px;margin-left:-5px;background:var(--panel);border-right:1px solid rgba(55,53,47,.09);border-bottom:1px solid rgba(55,53,47,.09);transform:rotate(45deg)}
.snch .tbox.reply{font-weight:500}
.snch .tg{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:7px;font-size:11.5px;font-weight:600}
.snch .tg.caution{color:#92400e;background:#fef3c7}
.snch .tg.route{color:#065f46;background:#d1fae5}
.snch .tg.plain{color:#5b21b6;background:#ede9fe}
@media (max-width:640px){
  .snch{min-height:820px;padding-top:84px}
  .snch .crowd{height:270px}
  .snch .tbox{font-size:11.5px;height:32px;padding:0 10px 0 6px}
}
@media (prefers-reduced-motion:reduce){.snch *{animation:none!important;transition:none!important}}
`;

export interface SellNestCrowdHeroProps {
  brand?: string;
  signals?: StorefrontSignal[];
  onOpenCreateStore?: (handle?: string) => void;
  onScrollToDemo?: () => void;
  className?: string;
}

export function SellNestCrowdHero({
  brand = "SellNest",
  signals = DEFAULT_SIGNALS,
  onOpenCreateStore,
  onScrollToDemo,
  className = "",
}: SellNestCrowdHeroProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [handleInput, setHandleInput] = useState("");

  const handleClaimStore = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = handleInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (clean) {
      window.location.href = `/signup?handle=${encodeURIComponent(clean)}`;
      return;
    }
    if (onOpenCreateStore) {
      onOpenCreateStore();
    } else {
      window.location.href = "/signup";
    }
  };

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const $ = (s: string) => root.querySelector(s) as HTMLElement;

    const frozen =
      !!navigator.webdriver || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const A: typeof animate | null = frozen ? null : animate;

    let seed = frozen ? 11 : (Math.random() * 1e9) | 0;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const ease = (k: number) =>
      k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

    const fx = $(".fx") as HTMLCanvasElement;
    const ctx = fx?.getContext("2d");
    const btile = $(".btile");
    const crowd = $(".crowd");
    const cbox = $(".cbox");
    const clab = $(".cbox .lab");
    const ctxt = $(".cbox .txt");
    if (!fx || !ctx || !btile || !crowd || !cbox || !clab || !ctxt) return;
    const g: CanvasRenderingContext2D = ctx;

    const dpr = Math.min(devicePixelRatio || 1, 2);
    let W = root.clientWidth;
    let H = root.clientHeight;
    let BX = W / 2;
    let BY = 460;
    let TOP = 540;
    let BH = 330;

    const size = () => {
      const rootRect = root.getBoundingClientRect();
      W = root.clientWidth;
      H = root.clientHeight;
      fx.width = W * dpr;
      fx.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      const beaconRect = btile.getBoundingClientRect();
      BX = beaconRect.left - rootRect.left + beaconRect.width / 2;
      BY = beaconRect.top - rootRect.top + beaconRect.height / 2;

      const crowdRect = crowd.getBoundingClientRect();
      TOP = crowdRect.top - rootRect.top;
      BH = crowdRect.height || 330;
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(root);

    const AC = getComputedStyle(root).getPropertyValue("--ac").trim() || "124,58,237";
    const COL = `rgb(${AC})`;
    const al = (o: number) => `rgba(${AC},${o})`;

    const P: any[] = [];
    crowd.innerHTML = "";

    const fade = (p: any) =>
      `blur(${Math.max(0, (74 - p.t) * 0.045).toFixed(2)}px) contrast(${(
        0.38 +
        0.3 * p.depth
      ).toFixed(2)}) brightness(${(1 / (0.72 + 0.14 * p.depth)).toFixed(2)})`;

    function place(p: any, anywhere: boolean) {
      p.t = 30 + rnd() * 54;
      p.depth = (p.t - 30) / 54;
      p.w = (W < 640 ? 115 : 142) + (p.t - 30) * (W < 640 ? 1.85 : 2.5);
      p.h = p.w * 1.35;
      p.dir = rnd() < 0.5 ? 1 : -1;
      p.speed = 104 / (12 + rnd() * 26);
      p.x = anywhere ? -4 + rnd() * 108 : p.dir > 0 ? -10 : 110;
      p.v = 1;
      p.state = "walk";
      p.reached = false;
      p.ph = rnd() * 6.283;
      p.f = 1.5 + p.speed * 0.22;
      p.bob = 0;
      p.px = (p.x / 100) * W;
      p.el.className = "pw";
      p.el.style.cssText = `top:${p.t.toFixed(2)}%;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(
        1
      )}px;z-index:${p.t | 0}`;
      p.img.src = PEEPS[(rnd() * PEEPS.length) | 0];
      p.img.style.filter = fade(p);
      p.img.style.transform = `scaleX(${p.dir})`;
    }

    const crowdCount = W < 640 ? 26 : 40;
    for (let i = 0; i < crowdCount; i++) {
      const el = document.createElement("div");
      el.innerHTML =
        '<div class="pe"><div class="hp"><img alt="" draggable="false" decoding="async"><i class="ok"><svg viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i></div></div>';
      crowd.appendChild(el);
      const p = {
        el,
        pe: el.firstChild as HTMLElement,
        hp: el.firstChild!.firstChild as HTMLElement,
        img: el.querySelector("img")!,
      };
      place(p, true);
      P.push(p);
    }

    const head = (p: any) => [p.px, TOP + (BH * p.t) / 100 - p.h / 2 + p.h * 0.3 + p.bob];

    const S: any[] = [0, 1, 2].map(() => {
      const tip = document.createElement("div");
      tip.className = "tip";
      tip.innerHTML = '<div class="cen"><div class="tbox"></div></div>';
      root.appendChild(tip);
      return { tip, box: tip.querySelector(".tbox"), p: null };
    });

    let comp: any = null;
    const pop = (el: HTMLElement, on: boolean) => {
      if (A) {
        A(
          el,
          { scale: on ? [0, 1] : [1, 0], opacity: on ? [0, 1] : [1, 0] },
          on ? { type: "spring", stiffness: 420, damping: 22 } : { duration: 0.2 }
        );
      } else {
        el.style.transform = `scale(${on ? 1 : 0})`;
        el.style.opacity = on ? "1" : "0";
      }
    };

    const flip = (s: any) => {
      const d = s.d;
      const set = () => {
        s.box.className = "tbox reply";
        s.box.innerHTML = `<span class="tg ${d.rc}">${d.rtag}</span>“${d.reply}”`;
      };
      if (A) {
        A(s.box, { rotateX: [0, 90] }, { duration: 0.14, ease: "easeIn" }).then(() => {
          set();
          A(
            s.box,
            { rotateX: [-90, 0] },
            { type: "spring", stiffness: 480, damping: 20 }
          );
        });
      } else {
        set();
      }
    };

    const hop = (p: any) => {
      if (A) {
        A(
          p.hp,
          { y: [0, -24, 0], scale: [1, 1.06, 1] },
          { duration: 0.6, ease: [0.3, 0, 0.3, 1] }
        );
      }
    };

    const bump = (k: number) => {
      if (A) {
        A(btile, { scale: [1, k, 1] }, { duration: 0.45, ease: [0.3, 0, 0.2, 1] });
      }
    };

    const hit = (c: string) => {
      if (frozen) return;
      const e = $("." + c);
      if (!e) return;
      e.classList.remove("hit");
      void e.offsetWidth;
      e.classList.add("hit");
    };

    let side = 1;
    let di = 0;
    let nextAt = 0.6;

    function pick() {
      const act = S.filter((s) => s.p).map((s) => s.p.px);
      const cx = W / 2;
      const minGap = W < 640 ? 220 : 380;
      const ok = (p: any) => {
        if (p.state !== "walk" || p.reached || p.t < 46) return false;
        const f = p.px + ((p.dir * p.speed) / 100) * W * 2.4;
        return (
          p.px > W * 0.14 &&
          p.px < W * 0.86 &&
          f > W * 0.1 &&
          f < W * 0.9 &&
          Math.abs(p.px - cx) > (W < 640 ? 60 : 120) &&
          act.every((a) => Math.abs(a - p.px) > minGap)
        );
      };
      let c = P.filter(ok);
      const pref = c.filter((p) => (p.px - cx) * side > 0);
      if (pref.length) c = pref;
      if (!c.length) return null;
      side = -side;
      return c[(rnd() * c.length) | 0];
    }

    function start(now: number) {
      const s = S.find((item) => !item.p);
      if (!s) {
        nextAt = now + 0.2;
        return;
      }
      const p = pick();
      if (!p) {
        nextAt = now + 0.3;
        return;
      }
      s.p = p;
      s.d = signals[di++ % signals.length];
      s.t0 = now;
      s.st = 0;
      s.ly = 0;
      nextAt = now + 2.4;
      p.state = "locked";
      p.el.style.zIndex = 200;
      p.img.style.filter = "none";
      p.img.style.transform = `scaleX(${p.dir}) scale(1.07)`;
    }

    const orderCard = (x: number, y: number, rot: number, sc: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(sc, sc);
      g.globalAlpha = 1;
      g.setLineDash([]);
      g.shadowColor = al(0.55);
      g.shadowBlur = 16;
      g.fillStyle = "#fff";
      g.strokeStyle = COL;
      g.lineWidth = 2;
      g.lineJoin = "round";
      g.beginPath();
      g.roundRect(-14, -10, 28, 22, 5);
      g.fill();
      g.shadowBlur = 0;
      g.stroke();
      g.beginPath();
      g.arc(0, -10, 6, Math.PI, 0);
      g.stroke();
      g.beginPath();
      g.moveTo(-6, 1);
      g.lineTo(-1.5, 5.5);
      g.lineTo(6.5, -3);
      g.stroke();
      g.restore();
    };

    function drawReach(s: any, a: number, now: number, hx: number, hy: number) {
      const p = s.p;
      const P0 = [BX, BY];
      const P1 = [(P0[0] + hx) / 2, Math.min(BY, hy) - (26 + Math.abs(hx - P0[0]) * 0.07)];
      const B = (u: number) => {
        const v = 1 - u;
        return [
          v * v * P0[0] + 2 * v * u * P1[0] + u * u * hx,
          v * v * P0[1] + 2 * v * u * P1[1] + u * u * hy,
        ];
      };
      const seg = (u0: number, u1: number, n: number) => {
        g.beginPath();
        for (let i = 0; i <= n; i++) {
          const q = B(u0 + ((u1 - u0) * i) / n);
          if (i) g.lineTo(q[0], q[1]);
          else g.moveTo(q[0], q[1]);
        }
        g.stroke();
      };

      g.strokeStyle = COL;
      g.lineCap = "round";

      if (a < 3.75) {
        const R = p.w * 0.27;
        const k = Math.min(1, a / 0.5);
        const e = 1 - Math.pow(1 - k, 3);
        g.save();
        g.translate(hx, hy);
        g.rotate(now * 1.2);
        g.globalAlpha = 0.9 * k;
        g.lineWidth = 2;
        g.setLineDash([R * 0.5, R * 0.285]);
        g.beginPath();
        g.arc(0, 0, R * (2.2 - 1.2 * e), 0, 6.2832);
        g.stroke();
        g.restore();
      }

      if (a < 6.2) {
        g.save();
        g.lineWidth = 1.25;
        if (a < 3.75) {
          g.globalAlpha = 0.55;
          g.setLineDash([3, 6]);
          g.lineDashOffset = -now * 24;
          seg(0, Math.min(1, a / 0.6), 28);
        } else {
          g.globalAlpha = 0.35 * Math.min(1, (6.2 - a) / 0.4);
          seg(0, 1, 28);
        }
        g.restore();
      }

      if (a >= 2.9 && a < 3.75) {
        const u = ease((a - 2.9) / 0.85);
        g.save();
        g.shadowColor = al(0.8);
        g.shadowBlur = 14;
        for (let i = 0; i < 14; i++) {
          const u1 = u - (0.46 * i) / 14;
          const u0 = u - (0.46 * (i + 1)) / 14;
          if (u1 <= 0) break;
          const f = 1 - i / 14;
          g.globalAlpha = f * 0.22;
          g.lineWidth = 16 * f;
          seg(Math.max(0, u0), u1, 3);
          g.globalAlpha = f * 0.95;
          g.lineWidth = 6 * f + 1;
          seg(Math.max(0, u0), u1, 3);
        }
        g.restore();
        const q = B(u);
        const q2 = B(Math.min(1, u + 0.02));
        const dx = q2[0] - q[0];
        orderCard(
          q[0],
          q[1],
          Math.atan2(q2[1] - q[1], Math.abs(dx) || 1e-6) * (dx >= 0 ? 1 : -1) * 0.55,
          Math.min(1, (a - 2.9) / 0.15)
        );
      }

      if (a >= 3.75 && a < 4.4) {
        const k = (a - 3.75) / 0.65;
        const e = 1 - Math.pow(1 - k, 3);
        g.save();
        g.globalAlpha = 1 - k;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(hx, hy, p.w * 0.2 + e * p.w * 0.32, 0, 6.2832);
        g.stroke();
        g.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const an = (i / 10) * 6.2832 + s.t0;
          const r0 = p.w * 0.3 + e * p.w * 0.22;
          const r1 = r0 + 12 * (1 - k);
          g.beginPath();
          g.moveTo(hx + Math.cos(an) * r0, hy + Math.sin(an) * r0);
          g.lineTo(hx + Math.cos(an) * r1, hy + Math.sin(an) * r1);
          g.stroke();
        }
        g.restore();
      }

      if (a >= 5.3 && a < 6) {
        const u = 1 - ease((a - 5.3) / 0.7);
        g.save();
        for (let i = 0; i < 8; i++) {
          const u0 = u + (0.22 * i) / 8;
          const u1 = u + (0.22 * (i + 1)) / 8;
          if (u0 >= 1) break;
          g.globalAlpha = (1 - i / 8) * 0.7;
          g.lineWidth = 3 * (1 - i / 10);
          seg(u0, Math.min(1, u1), 3);
        }
        const q = B(u);
        g.globalAlpha = 1;
        g.shadowColor = al(0.8);
        g.shadowBlur = 12;
        g.fillStyle = COL;
        g.beginPath();
        g.arc(q[0], q[1], 6, 0, 6.2832);
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(q[0], q[1], 2.4, 0, 6.2832);
        g.fill();
        g.restore();
      }
    }

    let mx = 0;
    let tmx = 0;
    const onMove = (e: PointerEvent) => {
      tmx = (e.clientX - root.getBoundingClientRect().left) / W - 0.5;
    };
    addEventListener("pointermove", onMove);

    function tick(now: number, dt: number, draw: boolean) {
      mx += (tmx - mx) * Math.min(1, dt * 4);
      for (const p of P) {
        const tv = p.state === "walk" ? 1 : p.state === "locked" ? 0.45 : 0;
        p.v += (tv - p.v) * Math.min(1, dt * 5);
        p.x += p.dir * p.speed * p.v * dt;
        if ((p.x > 111 || p.x < -11) && p.state === "walk") place(p, false);
        const s = Math.sin(now * Math.PI * p.f + p.ph);
        p.bob = -Math.abs(s) * (1.5 + 2.5 * p.depth) * p.v;
        p.px = (p.x / 100) * W - mx * p.depth * W * 0.02;
        if (draw) {
          p.pe.style.transform = `translate3d(${(p.px - p.w / 2).toFixed(1)}px,${(
            -p.h / 2 +
            p.bob
          ).toFixed(1)}px,0) rotate(${(s * 0.7 * p.v).toFixed(2)}deg)`;
        }
      }

      if (now >= nextAt) start(now);
      if (draw) g.clearRect(0, 0, W, H);

      for (const s of S) {
        if (!s.p) continue;
        const a = now - s.t0;
        const p = s.p;
        const d = s.d;

        if (s.st < 1 && a >= 0.9) {
          s.st = 1;
          s.box.className = "tbox";
          s.box.innerHTML = `<span class="tg ${d.tc}">${d.tag}</span>${d.signal}`;
          pop(s.box, true);
        }
        if (s.st < 2 && a >= 1.8) {
          s.st = 2;
          comp = { d, t0: now, n: -1 };
          clab.textContent = d.lab;
          ctxt.textContent = "";
          pop(cbox, true);
        }
        if (s.st < 3 && a >= 2.9) {
          s.st = 3;
          if (comp && comp.d === d) {
            pop(cbox, false);
            comp = null;
          }
          bump(1.16);
          hit("p1");
        }
        if (s.st < 4 && a >= 3.75) {
          s.st = 4;
          p.state = "read";
          p.reached = true;
          p.img.style.filter = `drop-shadow(0 0 14px ${al(0.6)})`;
          hop(p);
        }
        if (s.st < 5 && a >= 4.45) {
          s.st = 5;
          flip(s);
          hit("p2");
        }
        if (s.st < 6 && a >= 6) {
          s.st = 6;
          bump(1.1);
          p.el.classList.add("done");
        }
        if (s.st < 7 && a >= 6.7) {
          s.st = 7;
          pop(s.box, false);
          p.state = "walk";
          p.el.style.zIndex = p.t | 0;
          p.img.style.transform = `scaleX(${p.dir})`;
          p.img.style.filter = `drop-shadow(0 0 8px ${al(0.45)})`;
        }
        if (a >= 7.1) {
          s.p = null;
          continue;
        }
        if (draw) {
          const [hx, hy] = head(p);
          s.hx = hx;
          s.ty = hy - p.h * 0.21 - 14;
          let lift = 0;
          for (const o of S) {
            if (
              o !== s &&
              o.p &&
              o.t0 < s.t0 &&
              Math.abs(o.hx - hx) < 340 &&
              Math.abs(o.ty - s.ty) < 46
            ) {
              lift = -46;
            }
          }
          s.ly += (lift - s.ly) * Math.min(1, dt * 8);
          s.tip.style.transform = `translate(${hx.toFixed(1)}px,${(s.ty + s.ly).toFixed(1)}px)`;
          drawReach(s, a, now, hx, hy);
        }
      }

      if (comp) {
        const L = comp.d.line;
        const n = Math.ceil(Math.min(1, (now - comp.t0) / 0.8) * L.length);
        if (n !== comp.n) {
          comp.n = n;
          ctxt.textContent = L.slice(0, n);
        }
      }
    }

    let raf = 0;
    if (frozen) {
      let i = 0;
      for (; i < 1500; i++) {
        tick(i / 60, 1 / 60, false);
        if (
          i > 420 &&
          S.filter((s) => s.p).length > 1 &&
          S.some((s) => s.p && i / 60 - s.t0 > 3.32 && i / 60 - s.t0 < 3.4)
        ) {
          break;
        }
      }
      tick(i / 60, 0, true);
      $(".p1")?.classList.add("lit");
    } else {
      animate(
        root.querySelectorAll("h1 .w"),
        { opacity: [0, 1], y: [24, 0], filter: ["blur(8px)", "blur(0px)"] },
        { duration: 0.85, ease: [0.2, 0.7, 0.2, 1], delay: stagger(0.07) }
      );
      animate(
        root.querySelectorAll(".kick,.lead,.hero-actions"),
        { opacity: [0, 1], y: [14, 0] },
        { duration: 0.75, ease: [0.2, 0.7, 0.2, 1], delay: stagger(0.1, { startDelay: 0.2 }) }
      );
      animate(btile, { scale: [0, 1] }, { type: "spring", stiffness: 300, damping: 16, delay: 0.55 });
      animate(crowd, { opacity: [0, 1] }, { duration: 0.85 });

      let last = performance.now();
      let now = 0;
      const loop = (ms: number) => {
        const dt = Math.min(0.25, Math.max(0, (ms - last) / 1000));
        last = ms;
        now += dt;
        tick(now, dt, true);
        raf = requestAnimationFrame(loop);
      };
      loop(last);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("pointermove", onMove);
      S.forEach((s) => s.tip.remove());
      crowd.innerHTML = "";
    };
  }, [signals]);

  return (
    <section ref={ref} className={`snch ${className}`}>
      <style>{CSS}</style>

      {/* Warm SellNest Ambient Background */}
      <div className="bg" aria-hidden="true">
        <i className="b1" />
        <i className="b2" />
        <i className="b3" />
        <i className="b4" />
        <div className="dome" />
        <svg className="grain">
          <filter id="snch-n">
            <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves={2} stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#snch-n)" />
        </svg>
      </div>

      {/* Hero Copy + Store Handle Claim Bar */}
      <div className="hero">
        <span className="kick">
          <i className="dot" />
          <span>{brand} Studio • 0% Commission • Direct UPI</span>
        </span>

        <h1>
          <span className="ph p1">
            <span className="w">Turn</span> <span className="w">casual</span>{" "}
            <span className="w">scrollers</span>
          </span>{" "}
          <span className="w">into</span>{" "}
          <span className="ph p2">
            <em>
              <span className="w">paying</span> <span className="w">orders.</span>
            </em>
          </span>
        </h1>

        <p className="lead">
          {brand} turns your Instagram bio link into a real storefront. Shoppers choose variants,
          delivery slots &amp; notes, then send paid UPI orders straight to your WhatsApp.
        </p>

        <div className="hero-actions mt-7 space-y-4">
          <form
            onSubmit={handleClaimStore}
            className="max-w-xl mx-auto p-1.5 bg-white/95 rounded-2xl md:rounded-full border border-stone-300/90 shadow-card hover:shadow-card-hover focus-within:border-purple-600 focus-within:ring-4 focus-within:ring-purple-100/80 transition-all flex flex-col md:flex-row items-center gap-2 backdrop-blur-sm"
          >
            <div className="flex items-center w-full px-4 py-2 md:py-1">
              <span className="text-xs md:text-sm font-bold text-charcoal-400 select-none tracking-tight">
                sellnest.store/
              </span>
              <input
                type="text"
                placeholder="yourbrand"
                value={handleInput}
                onChange={(e) =>
                  setHandleInput(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))
                }
                className="w-full bg-transparent text-sm md:text-base font-bold text-charcoal-900 placeholder:text-stone-300 focus:outline-none pl-1"
              />
            </div>
            <button
              type="submit"
              className="w-full md:w-auto shrink-0 flex items-center justify-center gap-2 bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs md:text-sm px-6 py-3.5 rounded-xl md:rounded-full shadow-purple-glow hover:shadow-purple-glow-lg transition-all duration-200 cursor-pointer active:scale-[0.98]"
            >
              <span>Create your free store</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-charcoal-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {handleInput ? (
                <>
                  Claim <strong className="text-charcoal-900">sellnest.store/{handleInput}</strong> free
                </>
              ) : (
                "Free forever • Direct UPI payment • Ready in 5 mins"
              )}
            </span>
            {onScrollToDemo && (
              <>
                <span className="text-stone-300 hidden sm:inline">•</span>
                <button
                  type="button"
                  onClick={onScrollToDemo}
                  className="inline-flex items-center gap-1.5 font-bold text-purple-700 hover:text-purple-900 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Explore live demo store</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Animated Beacon + Composing Pill + Customer Crowd Stage */}
      <div className="stage">
        <div className="beacon-wrap" aria-hidden="true">
          <div className="beacon">
            <div className="btile">
              <img src="/sellnest-icon.png" alt="SellNest" />
            </div>
          </div>
          <div className="compose">
            <div className="cen">
              <div className="cbox">
                <span className="lab" />
                <span className="txt" />
                <i className="caret" />
              </div>
            </div>
          </div>
        </div>

        <div className="crowd" aria-hidden="true" />
      </div>

      <canvas className="fx" aria-hidden="true" />
    </section>
  );
}

export default SellNestCrowdHero;

