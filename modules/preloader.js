(function () {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;

    const notifyDone = () => {
        window.dispatchEvent(new CustomEvent('preloader:done'));
    };

    if (
        document.documentElement.classList.contains('pl-skip') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        preloader.remove();
        notifyDone();
        return;
    }

    try {
        if (sessionStorage.getItem('pl-shown') === '1') {
            preloader.remove();
            notifyDone();
            return;
        }
        sessionStorage.setItem('pl-shown', '1');
    } catch (e) {}

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const stage = document.getElementById('pl-stage');
    const grid = document.getElementById('pl-grid');
    const pctEl = document.getElementById('pl-pct');
    const skipBtn = document.getElementById('pl-skip');
    const statusEl = document.getElementById('pl-status');
    const signal = document.getElementById('pl-signal');
    const trail2 = document.getElementById('pl-signal-2');
    const trail3 = document.getElementById('pl-signal-3');
    const faultMark = document.getElementById('pl-fault-mark');
    const rerouteTag = document.getElementById('pl-reroute-tag');
    const tildeEl = document.getElementById('pl-tilde');
    const nameEl = document.getElementById('pl-name');
    const barFill = document.getElementById('pl-bar-fill');
    const latencyEl = document.getElementById('pl-latency');
    const log1 = document.getElementById('pl-log-1');
    const log2 = document.getElementById('pl-log-2');
    const log3 = document.getElementById('pl-log-3');
    const tag2 = document.getElementById('pl-tag-2');

    const nodes = {
        n0: document.getElementById('pl-n0'),
        n1: document.getElementById('pl-n1'),
        n2: document.getElementById('pl-n2'),
        n3: document.getElementById('pl-n3'),
    };

    const rings = {
        n0: document.getElementById('pl-ring0'),
        n1: document.getElementById('pl-ring1'),
        n2: document.getElementById('pl-ring2'),
        n3: document.getElementById('pl-ring3'),
    };

    const labels = {
        n0: document.getElementById('pl-lbl0'),
        n1: document.getElementById('pl-lbl1'),
        n2: document.getElementById('pl-lbl2'),
        n3: document.getElementById('pl-lbl3'),
    };

    const edges = {
        e01: document.getElementById('pl-e01'),
        e12: document.getElementById('pl-e12'),
        e23: document.getElementById('pl-e23'),
        e23new: document.getElementById('pl-e23-new'),
        loop: document.getElementById('pl-e-loop'),
    };

    const timers = [];
    const rafs = new Set();
    let finished = false;
    let currentPct = 0;

    const at = (ms, fn) => {
        const id = setTimeout(() => {
            if (!finished) fn();
        }, ms);
        timers.push(id);
        return id;
    };

    function setStatus(text, stateClass) {
        statusEl.textContent = text;
        statusEl.className = 'pl-status' + (stateClass ? ' ' + stateClass : '');
    }

    function setProgress(target, msText) {
        const startVal = currentPct;
        const startTime = performance.now();
        const dur = 180;
        barFill.style.width = target + '%';
        if (msText) latencyEl.textContent = msText;

        const tick = (now) => {
            if (finished) return;
            const p = Math.min(1, (now - startTime) / dur);
            const val = Math.round(startVal + (target - startVal) * p);
            currentPct = val;
            pctEl.textContent = String(val).padStart(3, '0') + '%';
            if (p < 1) {
                const id = requestAnimationFrame(tick);
                rafs.add(id);
            }
        };
        const id = requestAnimationFrame(tick);
        rafs.add(id);
    }

    function setSignalPos(x, y) {
        const tf = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
        signal.setAttribute('transform', tf);
        trail2.setAttribute('transform', tf);
        trail3.setAttribute('transform', tf);
    }

    function signalOn() {
        signal.classList.add('on');
        trail2.classList.add('on');
        trail3.classList.add('on');
    }

    function signalOff() {
        signal.classList.remove('on');
        trail2.classList.remove('on');
        trail3.classList.remove('on');
    }

    function animateAlongPath(edge, duration, onComplete) {
        const len = edge.getTotalLength();
        const start = performance.now();

        const step = (now) => {
            if (finished) return;
            const p = Math.min(1, (now - start) / duration);
            const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            const p1 = edge.getPointAtLength(ease * len);
            const t2 = Math.max(0, ease - 0.085 * (1 - p));
            const t3 = Math.max(0, ease - 0.17 * (1 - p));
            const p2 = edge.getPointAtLength(t2 * len);
            const p3 = edge.getPointAtLength(t3 * len);

            signal.setAttribute('transform', `translate(${p1.x.toFixed(1)} ${p1.y.toFixed(1)})`);
            trail2.setAttribute('transform', `translate(${p2.x.toFixed(1)} ${p2.y.toFixed(1)})`);
            trail3.setAttribute('transform', `translate(${p3.x.toFixed(1)} ${p3.y.toFixed(1)})`);

            if (p < 1) {
                const id = requestAnimationFrame(step);
                rafs.add(id);
            } else if (onComplete) {
                onComplete();
            }
        };

        const id = requestAnimationFrame(step);
        rafs.add(id);
    }

    function prepareDraw(edge) {
        const len = edge.getTotalLength();
        edge.style.strokeDasharray = len;
        edge.style.strokeDashoffset = len;
    }

    function drawIn(edge, duration) {
        edge.style.transition = `stroke-dashoffset ${duration}ms cubic-bezier(0.22, 1, 0.36, 1), stroke 160ms linear, opacity 180ms linear`;
        void edge.getBoundingClientRect();
        edge.style.strokeDashoffset = 0;
    }

    function pulseNode(key) {
        nodes[key].classList.add('on');
        labels[key].classList.add('on');
        const ring = rings[key];
        ring.classList.remove('pulse');
        void ring.getBoundingClientRect();
        ring.classList.add('pulse');
    }

    function scrambleBrand(duration) {
        const target = '~/kaif';
        const glyphs = '01/_#$*>';
        const start = performance.now();

        const step = (now) => {
            if (finished) return;
            const p = Math.min(1, (now - start) / duration);
            const locked = Math.floor(p * target.length);
            let out = '';

            for (let i = 0; i < target.length; i++) {
                if (i < locked) {
                    out += target[i];
                } else if (i < locked + 2) {
                    out += glyphs[Math.floor(Math.random() * glyphs.length)];
                }
            }

            tildeEl.textContent = out.slice(0, 2);
            nameEl.textContent = out.slice(2);

            if (p < 1) {
                const id = requestAnimationFrame(step);
                rafs.add(id);
            } else {
                tildeEl.textContent = '~/';
                nameEl.textContent = 'kaif';
            }
        };

        const id = requestAnimationFrame(step);
        rafs.add(id);
    }

    function finish() {
        if (finished) return;
        finished = true;

        timers.forEach(clearTimeout);
        rafs.forEach((id) => cancelAnimationFrame(id));
        rafs.clear();

        preloader.removeEventListener('click', onSkip);
        skipBtn.removeEventListener('click', onSkip);
        document.removeEventListener('keydown', onKeyDown);

        pctEl.textContent = '100%';
        barFill.style.width = '100%';
        document.documentElement.style.overflow = prevOverflow;
        preloader.classList.add('exit-shutter');
        notifyDone();

        setTimeout(() => {
            preloader.remove();
        }, 560);
    }

    function onSkip(e) {
        if (e) e.stopPropagation();
        finish();
    }

    function onKeyDown(e) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            finish();
        }
    }

    preloader.addEventListener('click', onSkip);
    skipBtn.addEventListener('click', onSkip);
    document.addEventListener('keydown', onKeyDown);

    function play() {
        [edges.e01, edges.e12, edges.e23, edges.e23new, edges.loop].forEach(prepareDraw);
        setSignalPos(60, 118);

        at(20, () => {
            stage.classList.add('is-ready');
            grid.classList.add('on');
            setStatus('BOOTING', 'is-active');
            setProgress(12, '04ms');
        });

        at(80, () => {
            pulseNode('n0');
            labels.n0.classList.add('active');
            drawIn(edges.e01, 150);
            log1.classList.add('on');
        });

        at(170, () => {
            pulseNode('n1');
            drawIn(edges.e12, 150);
        });

        at(260, () => {
            pulseNode('n2');
            drawIn(edges.e23, 150);
            setProgress(28, '07ms');
        });

        at(350, () => {
            pulseNode('n3');
        });

        at(410, () => {
            setStatus('PLANNING', 'is-active');
            edges.e01.classList.add('active');
            signalOn();
            animateAlongPath(edges.e01, 160, () => {
                edges.e01.classList.remove('active');
                labels.n0.classList.remove('active');
                nodes.n1.classList.add('hit');
                labels.n1.classList.add('active');
                setProgress(44, '09ms');
            });
        });

        at(590, () => {
            nodes.n1.classList.remove('hit');
            labels.n1.classList.remove('active');
            edges.e12.classList.add('active');
            animateAlongPath(edges.e12, 165, () => {
                edges.e12.classList.remove('active');
            });
        });

        at(760, () => {
            signalOff();
            nodes.n2.classList.add('flash');
            labels.n2.classList.add('fault');
            edges.e23.classList.add('failed');
            faultMark.classList.add('on');
            stage.classList.add('is-fault', 'shake');
            setStatus('ERR_503', 'is-fault');
            log2.classList.add('on');
            setProgress(54, '18ms');
            at(250, () => stage.classList.remove('shake'));
        });

        at(1030, () => {
            nodes.n2.classList.remove('flash');
            labels.n2.classList.remove('fault');
            labels.n2.classList.add('active');
            stage.classList.remove('is-fault');
            setStatus('REROUTE', 'is-active');
            edges.e23new.classList.add('visible', 'active');
            drawIn(edges.e23new, 180);
            rerouteTag.classList.add('on');
        });

        at(1130, () => {
            setSignalPos(265, 134);
            signalOn();
            animateAlongPath(edges.e23new, 250, () => {
                labels.n2.classList.remove('active');
                edges.e23new.classList.remove('active');
                nodes.n3.classList.add('hit');
                labels.n3.classList.add('active');
                pulseNode('n3');
                tag2.textContent = 'HEALED';
                tag2.className = 'pl-tag is-healed';
                setProgress(80, '11ms');
            });
        });

        at(1430, () => {
            nodes.n3.classList.remove('hit');
            edges.loop.classList.add('active');
            drawIn(edges.loop, 280);
            scrambleBrand(340);
            animateAlongPath(edges.loop, 360, () => {
                edges.loop.classList.remove('active');
                labels.n3.classList.remove('active');
                signalOff();
                pulseNode('n0');
                nodes.n0.classList.add('hit');
                labels.n0.classList.add('active');
                stage.classList.add('is-locked');
                log3.classList.add('on');
                setStatus('READY', 'is-ready');
                setProgress(100, '12ms');
            });
        });

        at(2140, finish);
        at(3400, finish);
    }

    requestAnimationFrame(play);
})();