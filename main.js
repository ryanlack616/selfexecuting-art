/* main.js — the conductor.
 * Renders the notation (KaTeX), instantiates the performers,
 * wires the perform/reset buttons.
 */

(function () {
    'use strict';

    /* ---------- 1. render the scores ---------- */
    function renderNotation() {
        if (typeof katex === 'undefined') {
            // KaTeX failed to load (CDN blocked). Fall back to plain text.
            document.querySelectorAll('.katex-formula').forEach(function (el) {
                var f = el.getAttribute('data-formula');
                if (f) el.textContent = f;
            });
            return;
        }

        document.querySelectorAll('.katex-formula').forEach(function (el) {
            var formula = el.getAttribute('data-formula');
            if (!formula) return;
            try {
                katex.render(formula, el, {
                    displayMode: true,
                    throwOnError: false,
                    errorColor: '#ff6699'
                });
            } catch (err) {
                el.textContent = formula;
            }
        });
    }

    /* ---------- 2. instantiate performers ---------- */
    var instances = {};

    function buildPerformers() {
        Object.keys(PERFORMERS).forEach(function (id) {
            var canvas = document.getElementById(id + '-canvas');
            if (!canvas) return;
            try {
                instances[id] = new PERFORMERS[id](canvas);
            } catch (err) {
                console.error('performer failed to build:', id, err);
            }
        });
    }

    /* ---------- 3. wire the controls ---------- */
    function wireControls() {
        document.querySelectorAll('.perform-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-piece');
                var perf = instances[id];
                if (perf) perf.perform();
            });
        });

        document.querySelectorAll('.reset-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-piece');
                var perf = instances[id];
                if (perf) perf.reset();
            });
        });
    }

    /* ---------- 4. reduced motion ---------- */
    function prefersReducedMotion() {
        return window.matchMedia &&
               window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /* ---------- 5. boot ---------- */
    function boot() {
        renderNotation();
        buildPerformers();
        wireControls();

        // draw the static first frame of every piece so the page isn't blank
        Object.keys(instances).forEach(function (id) {
            instances[id].reset();
        });

        // if the user has reduced motion set, don't auto-play anything
        if (prefersReducedMotion()) {
            document.querySelectorAll('.perform-btn').forEach(function (b) {
                b.setAttribute('title', 'reduced motion is on — animations will still run on request');
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
