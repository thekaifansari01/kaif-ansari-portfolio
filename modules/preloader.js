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

    let isWarm = document.documentElement.classList.contains('pl-warm');

    try {
        if (sessionStorage.getItem('pl-session') === '1') {
            preloader.remove();
            notifyDone();
            return;
        }
        if (localStorage.getItem('pl-seen') === '1') {
            isWarm = true;
        }
        sessionStorage.setItem('pl-session', '1');
        localStorage.setItem('pl-seen', '1');
    } catch (e) {}

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const stage = document.getElementById('pl-stage');
    const grid = document.getElementById('pl-grid');
    const modeEl = document.getElementById('pl-mode');
    const pctEl = document.getElementById('pl-pct');
    const stepEl = document.getElementById('pl-step');
    const skipBtn = document.getElementById('pl-skip');
    const statusEl = document.getElementById('pl-status');
    const signal = document.getElementById('pl-signal');
    const trail2 = document.getElementById('pl-signal-2');
    const trail3 = document.getElementById('pl-signal-3');
    const faultMark = document.getElementById('pl-fault-mark');
    const rerouteTag = document.getElementById('pl-reroute-tag');
    const tildeEl = document.getElementById('pl-tilde');
    const nameEl = document.getElementById('pl-name');
    const tokEl = document.getElementById('pl-tok');
    const segs = Array.from(document.querySelectorAll('#pl-segs span'));
    const latencyEl = document.getElementById('pl-latency');
    const log1 = document.getElementById('pl-log-1');
    const log2 = document.getElementById('pl-log-2');
    const log3 = document.getElementById('pl-log-3');
    const log4 = document.getElementById('pl-log-4');
    const tag3 = document.getElementById('pl-tag-3');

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

    const sublabels = {
        n0: document.getElementById('pl-sub0'),
        n1: document.getElementById('pl-sub1'),
        n2: document.getElementById('pl-sub2'),
        n3: document.getElementById('pl-sub3'),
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

    function setStep(num) {
        stepEl.textContent = 'STEP 0' + num + '/04';
    }

    function setSegments(count, isFault) {
        segs.forEach((seg, idx) => {
            seg.classList.remove('on', 'fault');
            if (idx < count) {
                seg.classList.add(isFault && idx === count - 1 ? 'fault' : 'on');
            }
        });
    }

    function setMetrics(targetPct, msText, tokText, segCount, isFault) {
        const startVal = currentPct;
        const startTime = performance.now();
        const dur = isWarm ? 130 : 260;

        if (msText) latencyEl.textContent = msText;
        if (tokText) tokEl.textContent = tokText;
        if (typeof segCount === 'number') setSegments(segCount, isFault);

        const tick = (now) => {
            if (finished) return;
            const p = Math.min(1, (now - startTime) / dur);
            const val = Math.round(startVal + (targetPct - startVal) * p);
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
        sublabels[key].classList.add('on');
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
        setSegments(10, false);
        document.documentElement.style.overflow = prevOverflow;
        preloader.classList.add('exit-shutter');
        notifyDone();

        setTimeout(() => {
            preloader.remove();
        }, 600);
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

    function playWarm() {
        modeEl.textContent = 'WARM_BOOT // CACHED';
        modeEl.classList.add('is-warm');

        [edges.e01, edges.e12, edges.e23new, edges.loop].forEach(prepareDraw);
        edges.e23.style.display = 'none';
        setSignalPos(64, 124);

        at(10, () => {
            stage.classList.add('is-ready');
            grid.classList.add('on');
            setStatus('WARM_HIT', 'is-active');
            setStep(1);
            setMetrics(25, '03ms', '240 t/s', 3, false);
            ['n0', 'n1', 'n2', 'n3'].forEach(pulseNode);
            drawIn(edges.e01, 140);
            drawIn(edges.e12, 160);
            edges.e23new.classList.add('visible');
            drawIn(edges.e23new, 180);
            rerouteTag.classList.add('on');
            log1.classList.add('on');
        });

        at(180, () => {
            setStep(2);
            log2.classList.add('on');
            edges.e01.classList.add('active');
            signalOn();
            animateAlongPath(edges.e01, 130, () => {
                edges.e01.classList.remove('active');
                edges.e12.classList.add('active');
                setMetrics(55, '04ms', '310 t/s', 6, false);
                animateAlongPath(edges.e12, 130, () => {
                    edges.e12.classList.remove('active');
                    edges.e23new.classList.add('active');
                    setStep(3);
                    animateAlongPath(edges.e23new, 150, () => {
                        edges.e23new.classList.remove('active');
                        nodes.n3.classList.add('hit');
                        labels.n3.classList.add('active');
                        pulseNode('n3');
                    });
                });
            });
        });

        at(610, () => {
            setStep(4);
            nodes.n3.classList.remove('hit');
            edges.loop.classList.add('active');
            drawIn(edges.loop, 220);
            scrambleBrand(260);
            log4.classList.add('on');
            animateAlongPath(edges.loop, 270, () => {
                edges.loop.classList.remove('active');
                labels.n3.classList.remove('active');
                signalOff();
                pulseNode('n0');
                nodes.n0.classList.add('hit');
                labels.n0.classList.add('active');
                stage.classList.add('is-locked');
                setStatus('READY', 'is-ready');
                setMetrics(100, '04ms', '384 t/s', 10, false);
            });
        });

        at(1120, finish);
        at(1800, finish);
    }

    function playCold() {
        modeEl.textContent = 'COLD_BOOT // FULL_TRACE';

        [edges.e01, edges.e12, edges.e23, edges.e23new, edges.loop].forEach(prepareDraw);
        setSignalPos(64, 124);

        at(30, () => {
            stage.classList.add('is-ready');
            grid.classList.add('on');
            setStatus('BOOTING', 'is-active');
            setStep(1);
            setMetrics(8, '04ms', '042 t/s', 1, false);
        });

        at(160, () => {
            pulseNode('n0');
            labels.n0.classList.add('active');
            drawIn(edges.e01, 240);
            log1.classList.add('on');
        });

        at(360, () => {
            pulseNode('n1');
            drawIn(edges.e12, 240);
            setMetrics(18, '06ms', '096 t/s', 2, false);
        });

        at(560, () => {
            pulseNode('n2');
            drawIn(edges.e23, 240);
        });

        at(760, () => {
            pulseNode('n3');
            setMetrics(28, '07ms', '128 t/s', 3, false);
        });

        at(940, () => {
            setStatus('PLANNING', 'is-active');
            setStep(2);
            log2.classList.add('on');
            edges.e01.classList.add('active');
            signalOn();
            animateAlongPath(edges.e01, 340, () => {
                edges.e01.classList.remove('active');
                labels.n0.classList.remove('active');
                nodes.n1.classList.add('hit');
                labels.n1.classList.add('active');
                pulseNode('n1');
                setMetrics(44, '09ms', '194 t/s', 4, false);
            });
        });

        at(1420, () => {
            setStatus('TOOL_CALL', 'is-active');
            setStep(3);
            nodes.n1.classList.remove('hit');
            labels.n1.classList.remove('active');
            edges.e12.classList.add('active');
            animateAlongPath(edges.e12, 360, () => {
                edges.e12.classList.remove('active');
            });
        });

        at(1840, () => {
            signalOff();
            nodes.n2.classList.add('flash');
            labels.n2.classList.add('fault');
            edges.e23.classList.add('failed');
            faultMark.classList.add('on');
            stage.classList.add('is-fault', 'shake');
            setStatus('ERR_503', 'is-fault');
            log3.classList.add('on');
            setMetrics(52, '18ms', '000 t/s', 5, true);
            at(300, () => stage.classList.remove('shake'));
        });

        at(2380, () => {
            nodes.n2.classList.remove('flash');
            labels.n2.classList.remove('fault');
            labels.n2.classList.add('active');
            stage.classList.remove('is-fault');
            setStatus('SELF_HEAL', 'is-active');
            edges.e23new.classList.add('visible', 'active');
            drawIn(edges.e23new, 320);
            rerouteTag.classList.add('on');
            setMetrics(64, '14ms', '162 t/s', 6, false);
        });

        at(2660, () => {
            setSignalPos(282, 140);
            signalOn();
            animateAlongPath(edges.e23new, 480, () => {
                labels.n2.classList.remove('active');
                edges.e23new.classList.remove('active');
                nodes.n3.classList.add('hit');
                labels.n3.classList.add('active');
                pulseNode('n3');
                tag3.textContent = 'HEALED';
                tag3.className = 'pl-tag is-healed';
                setMetrics(80, '11ms', '276 t/s', 8, false);
            });
        });

        at(3260, () => {
            setStep(4);
            setStatus('VERIFYING', 'is-active');
            nodes.n3.classList.remove('hit');
            edges.loop.classList.add('active');
            drawIn(edges.loop, 540);
            scrambleBrand(620);
            animateAlongPath(edges.loop, 680, () => {
                edges.loop.classList.remove('active');
                labels.n3.classList.remove('active');
                signalOff();
                pulseNode('n0');
                nodes.n0.classList.add('hit');
                labels.n0.classList.add('active');
                stage.classList.add('is-locked');
                log4.classList.add('on');
                setStatus('VERIFIED', 'is-ready');
                setMetrics(100, '12ms', '348 t/s', 10, false);
            });
        });

        at(4550, finish);
        at(5600, finish);
    }

    requestAnimationFrame(isWarm ? playWarm : playCold);
})();