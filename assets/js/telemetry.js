/**
 * UI Telemetry & State Persistence Engine
 * Autor: Gheorghita Vladislav | Expert RC 251
 * Data: 19.05.2026 | Web Storage Integration (GDPR Compliant)
 */

// State Preservation Engineering: Web Storage Persistence validated by: Gheorghita Vladislav | 19.05.2026

(function () {
    'use strict';

    // =====================================================================
    // GDPR OPT-OUT CHECK — dacă utilizatorul a refuzat telemetria, oprim tot
    // =====================================================================
    if (localStorage.getItem('utm_telemetry_optout') === 'true') {
        console.log('%c[TELEMETRIE] Dezactivată de utilizator (GDPR Opt-Out)', 'color: #ff4466; font-weight: bold;');
        return;
    }

    // =====================================================================
    // 1. GESTIUNEA STORAGE-ULUI PERSISTENT (localStorage) - Numărul de vizite
    // Protecție: try-catch împotriva coruperii manuale a valorilor din storage
    // =====================================================================
    let visitCount = 1;

    try {
        const raw = localStorage.getItem('utm_telemetry_visits');
        if (raw === null) {
            visitCount = 1;
        } else {
            const parsed = parseInt(raw, 10);
            // Dacă valoarea nu e un număr valid (ex: utilizatorul a pus text manual)
            if (isNaN(parsed) || parsed < 0) {
                throw new Error('Valoare corupta in utm_telemetry_visits: ' + raw);
            }
            visitCount = parsed + 1;
        }
        localStorage.setItem('utm_telemetry_visits', visitCount);
    } catch (e) {
        // Resetare la starea de siguranță implicită
        console.warn('[TELEMETRIE] Storage corupt detectat. Resetare automata.', e.message);
        visitCount = 1;
        try {
            localStorage.setItem('utm_telemetry_visits', visitCount);
        } catch (e2) { /* storage indisponibil */ }
    }

    // =====================================================================
    // 2. GESTIUNEA STORAGE-ULUI VOLATIL (sessionStorage) - Ora startului sesiunii
    // sessionStorage se resetează automat la închiderea tab-ului
    // =====================================================================
    let sessionStartTime = null;

    try {
        sessionStartTime = sessionStorage.getItem('utm_session_start_time');
        if (sessionStartTime === null) {
            const now = new Date();
            sessionStartTime = now.toTimeString().split(' ')[0]; // Format HH:MM:SS
            sessionStorage.setItem('utm_session_start_time', sessionStartTime);
        }
    } catch (e) {
        sessionStartTime = new Date().toTimeString().split(' ')[0];
    }

    // =====================================================================
    // 3. SESSION DURATION ESTIMATOR
    // La închiderea paginii, calculăm durata vizitei și o salvăm în localStorage
    // Durată (sec) = Ora Închiderii - Ora Deschiderii (sessionStorage)
    // =====================================================================
    const sessionStartTimestamp = Date.now();

    window.addEventListener('beforeunload', function () {
        try {
            const durationSeconds = Math.round((Date.now() - sessionStartTimestamp) / 1000);

            // Citim array-ul istoric de durate
            let durationsRaw = localStorage.getItem('utm_session_durations');
            let durations = [];

            if (durationsRaw !== null) {
                durations = JSON.parse(durationsRaw);
                if (!Array.isArray(durations)) durations = [];
            }

            durations.push(durationSeconds);

            // Păstrăm maximum ultimele 20 de sesiuni
            if (durations.length > 20) durations = durations.slice(-20);

            localStorage.setItem('utm_session_durations', JSON.stringify(durations));

            // Calculăm media duratelor
            const avg = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
            console.log(`%c[TELEMETRIE] Durată sesiune curentă: ${durationSeconds}s | Medie istorică: ${avg}s`, 'color: #ffcc00;');

        } catch (e) {
            /* Eroare silențioasă la unload */
        }
    });

    // =====================================================================
    // 4. CONSTRUIREA PAYLOAD-ULUI DE TELEMETRIE
    // =====================================================================
    const telemetryPayload = {
        appId: typeof __app_id !== 'undefined' ? __app_id : 'RC251-UTM-PORTFOLIO',
        timestamp: new Date().toISOString(),
        userProfile: {
            historicalVisits: visitCount,
            sessionStartedAt: sessionStartTime,
            isNewUser: visitCount === 1
        },
        environment: {
            screenResolution: `${window.screen.width}x${window.screen.height}`,
            userAgent: navigator.userAgent,
            language: navigator.language
        }
    };

    // =====================================================================
    // 5. AFIȘARE ÎN CONSOLĂ (Dovada de funcționare pentru SS30)
    // =====================================================================
    console.group('%c[TELEMETRIE PERSISTENTĂ ACTIVĂ]', 'color: #00f2ff; font-weight: bold; font-size: 11px;');
    console.log(`%cUtilizatorul se află la vizita: %c${visitCount}`, 'color: #ffffff;', 'color: #00ff66; font-weight: bold; font-size: 13px;');
    console.log(`%cSesiunea curentă a început la ora: %c${sessionStartTime}`, 'color: #ffffff;', 'color: #ffcc00; font-weight: bold;');
    console.log(`%cUtilizator nou: %c${visitCount === 1 ? 'DA' : 'NU'}`, 'color: #ffffff;', 'color: #00cfff; font-weight: bold;');
    console.log('Payload complet:', telemetryPayload);
    console.groupEnd();

    // =====================================================================
    // 6. EXPEDIERE SECURE BEACON
    // =====================================================================
    if (navigator.sendBeacon) {
        navigator.sendBeacon(
            'https://analytics.rc251.utm.md/api/telemetry',
            JSON.stringify(telemetryPayload)
        );
    }

    // =====================================================================
    // 7. GDPR OPT-OUT — Injectare checkbox în footer
    // Dacă utilizatorul bifează, șterge tot storage-ul și dezactivează telemetria
    // =====================================================================
    document.addEventListener('DOMContentLoaded', function () {
        const footer = document.querySelector('footer');
        if (!footer) return;

        const optOutWrapper = document.createElement('div');
        optOutWrapper.style.cssText = 'text-align:center; margin-top:16px; font-size:13px; opacity:0.7;';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'gdpr-optout';
        checkbox.style.marginRight = '8px';
        checkbox.checked = localStorage.getItem('utm_telemetry_optout') === 'true';

        const label = document.createElement('label');
        label.htmlFor = 'gdpr-optout';
        label.textContent = 'Refuză cookies / telemetrie (GDPR)';
        label.style.cursor = 'pointer';

        checkbox.addEventListener('change', function () {
            if (this.checked) {
                localStorage.clear();
                sessionStorage.clear();
                localStorage.setItem('utm_telemetry_optout', 'true');
                console.log('%c[GDPR] Telemetria a fost dezactivată. Storage curățat.', 'color: #ff4466; font-weight: bold;');
            } else {
                localStorage.removeItem('utm_telemetry_optout');
                console.log('%c[GDPR] Telemetria a fost reactivată.', 'color: #00ff66; font-weight: bold;');
            }
        });

        optOutWrapper.appendChild(checkbox);
        optOutWrapper.appendChild(label);
        footer.appendChild(optOutWrapper);
    });

})();
