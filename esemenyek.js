// --- A GOOGLE TÁBLÁZATBÓL KÖZZÉTETT CSV LINK ---
const GOOGLE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQ43JAhbtm-5Ga3P_248iizag7emZJOeeREPYFgPyI1F7GK0_xAeOjJoHkSyt2Xd9IEq6g1FpA4PlTW/pub?gid=1851516518&single=true&output=csv";

let osszesRendezveny = [];
let kozelgoEsemenyekLista = [];
let elmultEsemenyekLista = [];
let elmultSzuroMod = "osszes";

const honapKulcsok = [
    ["január", "jan."], ["február", "febr.", "feb."], ["március", "márc."],
    ["április", "ápr."], ["május", "máj."], ["június", "jún."],
    ["július", "júl."], ["augusztus", "aug."], ["szeptember", "szept.", "szep."],
    ["október", "okt."], ["november", "nov."], ["december", "dec."]
];

function getForrasOsztaly() { return " sa"; }
function getForrasSzin() { return "#fbbf24"; }

function tisztitPlakatLink(url) {
    if (!url) return "";
    let tiszta = url.toString().trim().replace(/^["']|["']$/g, "");
    if (!tiszta) return "";
    if (!/^https?:\/\//i.test(tiszta)) {
        if (/^(www\.|drive\.google\.com|photos\.app\.goo\.gl|i\.imgur\.com|scontent)/i.test(tiszta)) {
            tiszta = "https://" + tiszta;
        } else {
            return "";
        }
    }
    return tiszta;
}

function elemzesEsemenyDatum(datumStr) {
    if (!datumStr) return null;
    const norm = datumStr.toLowerCase();
    const ma = new Date();
    ma.setHours(0, 0, 0, 0);
    const aktualisEv = ma.getFullYear();

    const szamosMatch = norm.match(/\b(20\d{2})\s*[.-]\s*(\d{1,2})\s*[.-]\s*(\d{1,2})\.?(?:\s*[–-]\s*(?:(20\d{2})\s*[.-]\s*)?(?:(\d{1,2})\s*[.-]\s*)?(\d{1,2})\.?)?/);
    if (szamosMatch) {
        const ev = parseInt(szamosMatch[1], 10);
        const ho = parseInt(szamosMatch[2], 10) - 1;
        const nap = parseInt(szamosMatch[3], 10);
        if (ho >= 0 && ho <= 11 && nap >= 1 && nap <= 31) {
            const start = new Date(ev, ho, nap);
            const endEv = szamosMatch[4] ? parseInt(szamosMatch[4], 10) : ev;
            const endHo = szamosMatch[5] ? parseInt(szamosMatch[5], 10) - 1 : ho;
            const endNap = szamosMatch[6] ? parseInt(szamosMatch[6], 10) : nap;
            return { start, end: new Date(endEv, endHo, endNap) };
        }
    }

    let honapIdx = -1;
    let talaltKulcs = "";
    for (let i = 0; i < honapKulcsok.length; i++) {
        for (const kulcs of honapKulcsok[i]) {
            if (norm.includes(kulcs)) {
                honapIdx = i;
                talaltKulcs = kulcs;
                break;
            }
        }
        if (honapIdx !== -1) break;
    }
    if (honapIdx === -1) return null;

    const evTalalat = norm.match(/\b(20\d{2})\b/);
    const vanExplicitEv = Boolean(evTalalat);
    let ev = vanExplicitEv ? parseInt(evTalalat[1], 10) : aktualisEv;
    const honapUtaniResz = norm.split(talaltKulcs)[1] || "";

    if (honapUtaniResz.includes("első szombat")) {
        const szamolElsoSzombat = (y) => {
            const elsoNap = new Date(y, honapIdx, 1);
            const eltolas = (6 - elsoNap.getDay() + 7) % 7;
            return new Date(y, honapIdx, 1 + eltolas);
        };
        let szombat = szamolElsoSzombat(ev);
        if (!vanExplicitEv && szombat < ma) szombat = szamolElsoSzombat(ev + 1);
        return { start: szombat, end: new Date(szombat) };
    }

    const napRangeTalalat = honapUtaniResz.match(/(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?/);
    if (napRangeTalalat) {
        const startNap = parseInt(napRangeTalalat[1], 10);
        const endNap = napRangeTalalat[2] ? parseInt(napRangeTalalat[2], 10) : startNap;
        let start = new Date(ev, honapIdx, startNap);
        let end = new Date(ev, honapIdx, endNap);
        if (!vanExplicitEv && end < ma) {
            start = new Date(ev + 1, honapIdx, startNap);
            end = new Date(ev + 1, honapIdx, endNap);
        }
        return { start, end };
    }

    let start = new Date(ev, honapIdx, 1);
    let end = new Date(ev, honapIdx + 1, 0);
    if (!vanExplicitEv && end < ma) {
        start = new Date(ev + 1, honapIdx, 1);
        end = new Date(ev + 1, honapIdx + 1, 0);
    }
    return { start, end };
}

function frissitRendezettEsemenyeket() {
    const ma = new Date();
    ma.setHours(0, 0, 0, 0);

    const kozelgo = [];
    const elmult = [];

    for (const r of osszesRendezveny) {
        const datumInfo = elemzesEsemenyDatum(r.datum);
        const isElmult = Boolean(r.korabbi) || (datumInfo !== null && datumInfo.end < ma);
        const elem = {
            ...r,
            datumObj: datumInfo ? datumInfo.start : null,
            datumVegeObj: datumInfo ? datumInfo.end : null,
            isElmult,
            rendezesiIdo: datumInfo ? datumInfo.start.getTime() : Number.MAX_SAFE_INTEGER
        };

        if (isElmult) elmult.push(elem);
        else kozelgo.push(elem);
    }

    kozelgo.sort((a, b) => a.rendezesiIdo - b.rendezesiIdo);
    elmult.sort((a, b) => b.rendezesiIdo - a.rendezesiIdo);

    kozelgoEsemenyekLista = kozelgo;
    elmultEsemenyekLista = elmult;

    const esemenyInput = document.getElementById("esemeny-input");
    const szuro = (esemenyInput && kiemeltTalalkozoCel && esemenyInput.value.trim() === kiemeltTalalkozoCel.nev)
        ? ""
        : (esemenyInput ? esemenyInput.value : "");
    if (typeof renderEsemenyLegordulo === "function") renderEsemenyLegordulo(szuro);
    if (typeof renderElmultRendezvenyek === "function") renderElmultRendezvenyek();
}

function valtElmultSzuro(mod) {
    elmultSzuroMod = mod;
    document.getElementById("btn-elmult-osszes").classList.toggle("aktiv", mod === "osszes");
    document.getElementById("btn-elmult-kozel").classList.toggle("aktiv", mod === "kozel");
    if (typeof renderElmultRendezvenyek === "function") renderElmultRendezvenyek();
}

function renderElmultRendezvenyek() {
    const kontener = document.getElementById("elmult-rendezvenyek-tartalom");
    const szamlalo = document.getElementById("elmult-szamlalo");
    const szuroSav = document.getElementById("elmult-szuro-sav");
    if (!kontener) return;

    if (aktualisCel && szuroSav) szuroSav.style.display = "flex";
    else if (szuroSav) szuroSav.style.display = "none";

    let lista = elmultEsemenyekLista.map((ev, eredetiIdx) => ({
        ...ev,
        eredetiIdx,
        tavKm: aktualisCel ? Math.round(tavolsagKm(aktualisCel.lat, aktualisCel.lng, ev.lat, ev.lng)) : null
    }));

    if (aktualisCel && elmultSzuroMod === "kozel") {
        lista = lista.filter(ev => ev.tavKm !== null && ev.tavKm <= 20);
    }

    if (szamlalo) szamlalo.innerText = `${lista.length} esemény`;

    if (lista.length === 0) {
        kontener.innerHTML = aktualisCel && elmultSzuroMod === "kozel"
            ? `<p class="ures-allapot">${aktualisCel.nev} 20 km-es körzetében nincs rögzített elmúlt esemény.</p>`
            : `<p class="ures-allapot">Jelenleg nincs elmúlt esemény a listában.</p>`;
        return;
    }

    const listaHtml = lista.map((rend) => {
        const tavSzoveg = rend.tavKm !== null ? ` (${rend.tavKm === 0 ? "helyben" : rend.tavKm + " km"})` : "";
        const isKiemelt = kiemeltTalalkozoCel && kiemeltTalalkozoCel.nev === rend.nev;
        const plakatUrl = rend.plakatUrl || rend.url || "";
        const plakatGomb = plakatUrl
            ? `<button type="button" class="plakat-kis-gomb" onclick="event.stopPropagation(); nyitPlakatNezo(decodeURIComponent('${encodeURIComponent(plakatUrl)}'), decodeURIComponent('${encodeURIComponent(rend.nev)}'), decodeURIComponent('${encodeURIComponent(rend.datum)}'), decodeURIComponent('${encodeURIComponent(rend.hely)}'))">🖼️ Plakát</button>`
            : "";

        return `
            <li class="rendezveny-elem elmult-elem${isKiemelt ? ' aktiv' : ''}" onclick="mutatElmultRendezveny(${rend.eredetiIdx})">
                <div class="rendezveny-cim">${rend.nev}</div>
                <div class="rendezveny-meta">
                    <span>📅 <b>${rend.datum}</b> (lezajlott)</span>
                    <span>📍 ${rend.hely}${tavSzoveg}</span>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin-top:2px;">
                        <span class="elo-jelveny sa">👥 Közösségi naptár</span>
                        ${plakatGomb}
                    </div>
                </div>
            </li>
        `;
    }).join("");

    kontener.innerHTML = `<ul class="rendezveny-lista">${listaHtml}</ul>`;
}

function mutatElmultRendezveny(elmultIdx) {
    const rend = elmultEsemenyekLista[elmultIdx];
    if (!rend) return;

    let varosIdx = -1;
    if (rend.varosNev) {
        varosIdx = varosok.findIndex(v => ekezetNelkul(v.nev) === ekezetNelkul(rend.varosNev));
    }
    if (varosIdx === -1 && rend.hely) {
        const helyVaros = rend.hely.split(",")[0].split("(")[0].trim();
        varosIdx = varosok.findIndex(v => ekezetNelkul(v.nev) === ekezetNelkul(helyVaros));
    }
    if (varosIdx === -1) {
        let minTav = Infinity;
        varosok.forEach((v, idx) => {
            const t = tavolsagKm(v.lat, v.lng, rend.lat, rend.lng);
            if (t < minTav) { minTav = t; varosIdx = idx; }
        });
    }
    if (varosIdx === -1) return;

    kiemeltTalalkozoCel = rend;
    const esemenyInput = document.getElementById("esemeny-input");
    if (esemenyInput) esemenyInput.value = "";

    if (typeof frissitKivalasztottEsemenySav === "function") {
        frissitKivalasztottEsemenySav(rend, true);
    } else {
        const sav = document.getElementById("legkozelebbi-sav");
        if (sav) {
            sav.style.display = "block";
            sav.classList.add("elmult-sav");
            sav.innerHTML = `📜 Ez történt eddig: <b>${rend.nev}</b><br>📅 ${rend.datum} (lezajlott esemény) • 📍 ${rend.hely}`;
        }
    }

    if (typeof valasztCelElem === "function") valasztCelElem(varosIdx, true);
    renderElmultRendezvenyek();
}

function frissitMotorosRendezvenyek(cel) {
    const feldolgozott = kozelgoEsemenyekLista.map(r => ({
        ...r, tavKm: Math.round(tavolsagKm(cel.lat, cel.lng, r.lat, r.lng))
    }));

    const kozeli = feldolgozott.filter(r => r.tavKm <= 20).sort((a, b) => a.tavKm - b.tavKm);
    let megjegyzes = "Kattints egy közelgő eseményre a helyszín térképes megtekintéséhez:";

    if (kozeli.length > 0) {
        aktualisRendezvenyek = kozeli;
    } else {
        aktualisRendezvenyek = feldolgozott.sort((a, b) => a.tavKm - b.tavKm).slice(0, 3);
        megjegyzes = "20 km-en belül nincs közelgő találkozó, a legközelebbi régiós események:";
    }

    if (aktualisRendezvenyek.length === 0) {
        document.getElementById("motoros-rendezvenyek-tartalom").innerHTML = `<p class="ures-allapot">Jelenleg nincs közelgő motoros találkozó a naptárban. Kattints a <b>➕ Beküldés</b> gombra, ha tudsz egyről!</p>`;
        return;
    }

    const listaHtml = aktualisRendezvenyek.map((rend, index) => {
        const isKiemelt = kiemeltTalalkozoCel && kiemeltTalalkozoCel.nev === rend.nev;
        const plakatUrl = rend.plakatUrl || rend.url || "";
        const plakatGomb = plakatUrl
            ? `<button type="button" class="plakat-kis-gomb" onclick="event.stopPropagation(); nyitPlakatNezo(decodeURIComponent('${encodeURIComponent(plakatUrl)}'), decodeURIComponent('${encodeURIComponent(rend.nev)}'), decodeURIComponent('${encodeURIComponent(rend.datum)}'), decodeURIComponent('${encodeURIComponent(rend.hely)}'))">🖼️ Plakát</button>`
            : "";

        return `
            <li class="rendezveny-elem${isKiemelt ? ' aktiv' : ''}" id="rend-elem-${index}" onclick="mutatRendezveny(${index})">
                <div class="rendezveny-cim">${rend.nev}</div>
                <div class="rendezveny-meta">
                    <span>📅 <b>${rend.datum}</b></span>
                    <span>📍 ${rend.hely} (${rend.tavKm === 0 ? "helyben" : rend.tavKm + " km"})</span>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin-top:2px;">
                        <span class="elo-jelveny sa">👥 Közösségi naptár</span>
                        ${plakatGomb}
                    </div>
                </div>
            </li>
        `;
    }).join("");

    document.getElementById("motoros-rendezvenyek-tartalom").innerHTML = `<p class="nevezetessegek-tipp">${megjegyzes}</p><ul class="rendezveny-lista">${listaHtml}</ul>`;
}

function parseCsvSor(sor, elvalaszto) {
    const eredmeny = [];
    let aktualis = "";
    let idezojelben = false;

    for (let i = 0; i < sor.length; i++) {
        const kar = sor[i];
        if (kar === '"') {
            if (idezojelben && sor[i + 1] === '"') {
                aktualis += '"';
                i++;
            } else {
                idezojelben = !idezojelben;
            }
        } else if (kar === elvalaszto && !idezojelben) {
            eredmeny.push(aktualis.trim());
            aktualis = "";
        } else {
            aktualis += kar;
        }
    }
    eredmeny.push(aktualis.trim());
    return eredmeny;
}

function feldolgozCsvSzoveget(csvSzoveg) {
    const sorok = (csvSzoveg || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter(s => s.trim().length > 0);
    const csvEsemenyek = [];

    if (sorok.length > 1) {
        const elvalaszto = sorok[0].includes(";") ? ";" : ",";
        const fejlecMezok = parseCsvSor(sorok[0], elvalaszto);
        const fejlecElso = (fejlecMezok[0] || "").toLowerCase();
        const fejlecVanIdobelyeg = fejlecElso.includes("időbélyeg") || fejlecElso.includes("timestamp");

        // Megkeressük a "Plakát linkje" oszlop indexét a fejléc alapján (alapértelmezetten F oszlop -> index 5)
        let plakatOszlopIdx = fejlecMezok.findIndex(h => {
            const norm = (h || "").toLowerCase();
            return norm.includes("plakát") || norm.includes("plakat") || norm.includes("kép") || norm.includes("kep") || norm.includes("link") || norm.includes("poster");
        });
        if (plakatOszlopIdx === -1) {
            plakatOszlopIdx = fejlecVanIdobelyeg ? 5 : 4;
        }

        for (let i = 1; i < sorok.length; i++) {
            const mezok = parseCsvSor(sorok[i], elvalaszto);
            const eltolas = fejlecVanIdobelyeg ? 1 : 0;

            if (mezok.length >= 4 + eltolas && mezok[0 + eltolas]) {
                const nev = (mezok[0 + eltolas] || "").replace(/^["']|["']$/g, "");
                const datum = (mezok[1 + eltolas] || "").replace(/^["']|["']$/g, "");
                const idopont = (mezok[2 + eltolas] || "").replace(/^["']|["']$/g, "");
                const hely = (mezok[3 + eltolas] || "").replace(/^["']|["']$/g, "");
                const nyersPlakat = mezok[plakatOszlopIdx] || "";
                const plakatUrl = tisztitPlakatLink(nyersPlakat);

                const teljesDatum = idopont ? `${datum} (${idopont})` : datum;
                const varosTalalat = typeof keresHelyszintSzovegben === "function"
                    ? (keresHelyszintSzovegben(hely) || keresHelyszintSzovegben(nev))
                    : null;

                let megjelenitettHely = hely;
                if (!megjelenitettHely && varosTalalat) {
                    megjelenitettHely = `${varosTalalat.nev} (${varosTalalat.rovidMegye})`;
                } else if (varosTalalat && typeof ekezetNelkul === "function" && ekezetNelkul(megjelenitettHely) === ekezetNelkul(varosTalalat.nev)) {
                    megjelenitettHely = `${varosTalalat.nev} (${varosTalalat.rovidMegye})`;
                }

                csvEsemenyek.push({
                    nev: nev,
                    datum: teljesDatum,
                    hely: megjelenitettHely,
                    varosNev: varosTalalat ? varosTalalat.nev : "Budapest",
                    lat: varosTalalat ? varosTalalat.lat : 47.4979,
                    lng: varosTalalat ? varosTalalat.lng : 19.0402,
                    forras: "saját",
                    plakatUrl: plakatUrl,
                    url: plakatUrl,
                    korabbi: false
                });
            }
        }
    }

    osszesRendezveny = csvEsemenyek;
    frissitRendezettEsemenyeket();

    if (typeof aktualisCel !== "undefined" && aktualisCel) {
        if (typeof frissitMotorosRendezvenyek === "function") frissitMotorosRendezvenyek(aktualisCel);
        if (typeof renderElmultRendezvenyek === "function") renderElmultRendezvenyek();
    }

    return csvEsemenyek.length;
}

async function fetchIdokorlattal(url, ms = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        return await fetch(url, { signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

function ervenyesCsvE(szoveg) {
    if (!szoveg || szoveg.trim().length < 10) return false;
    const eleje = szoveg.trim().toLowerCase();
    if (eleje.startsWith("<!doctype") || eleje.startsWith("<html") || eleje.includes("<body")) return false;
    return true;
}

async function letoltGoogleCsv() {
    const frissUrl = `${GOOGLE_SHEET_CSV_URL}&t=${Date.now()}`;

    try {
        const res = await fetchIdokorlattal(GOOGLE_SHEET_CSV_URL, 7000);
        if (res.ok) {
            const szoveg = await res.text();
            if (ervenyesCsvE(szoveg)) return szoveg;
        }
    } catch (e) {}

    const proxyUrlLista = [
        `https://corsproxy.io/?url=${encodeURIComponent(frissUrl)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(frissUrl)}`,
        `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(frissUrl)}`
    ];

    for (const proxyUrl of proxyUrlLista) {
        try {
            const res = await fetchIdokorlattal(proxyUrl, 8000);
            if (res.ok) {
                const szoveg = await res.text();
                if (ervenyesCsvE(szoveg)) return szoveg;
            }
        } catch (e) {}
    }

    throw new Error("A Google Táblázat nem érhető el (ellenőrizd a nyilvános közzétételt).");
}

// Automatikus Google Táblázat CSV betöltés
async function frissitOsszesRendezveny() {
    const allapotDoboz = document.getElementById("forras-allapot");
    const frissitGomb = document.getElementById("btn-frissit-rendezvenyek");

    if (frissitGomb) frissitGomb.disabled = true;
    if (allapotDoboz) {
        allapotDoboz.classList.remove("sikeres");
        allapotDoboz.innerText = "⏳ Események letöltése a Google felhőből...";
    }

    try {
        if (!GOOGLE_SHEET_CSV_URL || GOOGLE_SHEET_CSV_URL.includes("IDE_MASOLD")) {
            throw new Error("Nincs megadva a Google Sheets CSV link.");
        }

        const csvSzoveg = await letoltGoogleCsv();
        const db = feldolgozCsvSzoveget(csvSzoveg);

        try {
            localStorage.setItem("motoros_google_csv_cache", csvSzoveg);
        } catch (e) {}

        const ido = new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
        if (allapotDoboz) {
            allapotDoboz.classList.add("sikeres");
            allapotDoboz.innerHTML = `🟢 Naptár szinkronizálva (${ido}): <b>${db} esemény</b>`;
        }
    } catch (err) {
        let mentettDb = 0;
        try {
            const mentettCsv = localStorage.getItem("motoros_google_csv_cache");
            if (mentettCsv && ervenyesCsvE(mentettCsv)) {
                mentettDb = feldolgozCsvSzoveget(mentettCsv);
            }
        } catch (e) {}

        if (allapotDoboz) {
            allapotDoboz.innerHTML = mentettDb > 0
                ? `⚠️ Offline mód (${mentettDb} korábbi esemény). A frissítéshez ellenőrizd a Google Táblázat nyilvános megosztását!`
                : `⚠️ Nem sikerült betölteni az eseményeket. Nyisd meg a Google Táblázatban a <b>Megosztás</b> gombot, és állítsd <b>„Bárki, aki rendelkezik a linkkel”</b> opcióra!`;
        }
    } finally {
        if (frissitGomb) frissitGomb.disabled = false;
    }
}
