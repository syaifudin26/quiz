import React, { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  BookOpen, LayoutDashboard, Plus, FileSpreadsheet, BarChart3, Settings,
  Search, Play, Pencil, Trash2, Copy, Upload, Download, CheckCircle2,
  Clock3, Users, Trophy, X, ArrowLeft, Save, Eye, Sparkles
} from "lucide-react";

const starterQuestions = [
  { question: "Apa kepanjangan dari BPS?", options: ["Badan Pusat Statistik", "Badan Pengelola Survei", "Biro Pembangunan Statistik", "Balai Pusat Sosial"], answer: 0, seconds: 20, points: 1000 },
  { question: "Berapa hasil 12 × 8?", options: ["86", "92", "96", "108"], answer: 2, seconds: 20, points: 1000 },
  { question: "Ibu kota Provinsi Jawa Tengah adalah ...", options: ["Purwodadi", "Surakarta", "Magelang", "Semarang"], answer: 3, seconds: 20, points: 1000 }
];
const STORAGE_KEY = "quiz_sets_v2";
const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const blankQuestion = () => ({ id: makeId(), question: "", options: ["", "", "", ""], answer: 0, seconds: 20, points: 1000 });

function readSets() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(saved) && saved.length ? saved : [{ id: "starter", title: "Kuis Pemanasan", description: "Contoh kuis untuk mulai mencoba.", questions: starterQuestions }];
  } catch {
    return [{ id: "starter", title: "Kuis Pemanasan", description: "Contoh kuis untuk mulai mencoba.", questions: starterQuestions }];
  }
}
function normalizeHeader(value) {
  return String(value ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");
}
function importWorkbook(file) {
  return file.arrayBuffer().then(buffer => {
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    if (!rows.length) throw new Error("Sheet pertama kosong.");
    return rows.map((row, index) => {
      const data = {};
      Object.entries(row).forEach(([key, value]) => data[normalizeHeader(key)] = value);
      const get = (...keys) => {
        for (const key of keys) if (data[key] !== undefined && data[key] !== "") return data[key];
        return "";
      };
      const question = String(get("pertanyaan", "soal", "question")).trim();
      const options = ["A", "B", "C", "D", "E"].map(letter => String(get(letter, `pilihan${letter}`, `option${letter}`)).trim()).filter(Boolean);
      const rawAnswer = String(get("kunci", "jawabanbenar", "answer", "correctanswer")).trim().toUpperCase();
      const answer = /^[A-E]$/.test(rawAnswer) ? rawAnswer.charCodeAt(0) - 65 : Number(rawAnswer);
      const seconds = Number(get("waktu", "durasi", "seconds", "timelimit") || 20);
      const points = Number(get("poin", "points", "skor") || 1000);
      if (!question) throw new Error(`Baris ${index + 2}: kolom Pertanyaan kosong.`);
      if (options.length < 2) throw new Error(`Baris ${index + 2}: minimal isi pilihan A dan B.`);
      if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) throw new Error(`Baris ${index + 2}: kunci jawaban tidak cocok dengan pilihan.`);
      return { id: makeId(), question, options, answer, seconds: Math.min(300, Math.max(5, seconds || 20)), points: Math.max(0, points || 1000) };
    });
  });
}

export default function App() {
  const [sets, setSets] = useState(readSets);
  const [page, setPage] = useState("dashboard");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState([blankQuestion()]);
  const [imported, setImported] = useState([]);
  const [importName, setImportName] = useState("");
  const [notice, setNotice] = useState("");
  const [playing, setPlaying] = useState(null);
  const [playIndex, setPlayIndex] = useState(0);
  const [playAnswers, setPlayAnswers] = useState([]);
  const [playerName, setPlayerName] = useState("Pemain");
  const [showTemplate, setShowTemplate] = useState(false);
  const fileRef = useRef(null);

  const persist = next => {
    setSets(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };
  const filtered = useMemo(() => sets.filter(s => s.title.toLowerCase().includes(query.toLowerCase())), [sets, query]);
  const totalQuestions = sets.reduce((n, s) => n + s.questions.length, 0);

  function openNew() {
    setEditingId(null); setTitle(""); setDescription(""); setDraft([blankQuestion()]); setImported([]); setPage("editor");
  }
  function openEdit(set) {
    setEditingId(set.id); setTitle(set.title); setDescription(set.description || "");
    setDraft(set.questions.map(q => ({ ...q, options: [...q.options] }))); setImported([]); setPage("editor");
  }
  function updateQuestion(index, patch) {
    setDraft(current => current.map((q, i) => i === index ? { ...q, ...patch } : q));
  }
  function updateOption(qIndex, oIndex, value) {
    setDraft(current => current.map((q, i) => i === qIndex ? { ...q, options: q.options.map((o, j) => j === oIndex ? value : o) } : q));
  }
  function addQuestion() { setDraft(current => [...current, blankQuestion()]); }
  function removeQuestion(index) { setDraft(current => current.length === 1 ? current : current.filter((_, i) => i !== index)); }
  function saveQuiz() {
    const clean = draft.map(q => ({ ...q, question: q.question.trim(), options: q.options.map(o => o.trim()).filter(Boolean) }));
    const invalid = clean.findIndex(q => !q.question || q.options.length < 2 || q.answer >= q.options.length);
    if (invalid >= 0) { setNotice(`Periksa soal nomor ${invalid + 1}: pertanyaan, minimal dua pilihan, dan kunci jawaban wajib valid.`); return; }
    const quiz = { id: editingId || makeId(), title: title.trim() || "Kuis Tanpa Judul", description: description.trim(), questions: clean, updatedAt: new Date().toISOString() };
    const next = editingId ? sets.map(s => s.id === editingId ? quiz : s) : [quiz, ...sets];
    persist(next); setNotice("Kuis tersimpan di bank kuis pada browser ini."); setPage("library");
  }
  async function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const questions = await importWorkbook(file);
      setImported(questions); setImportName(file.name); setTitle(file.name.replace(/\.(xlsx|xls)$/i, ""));
      setDescription("Diimpor dari Excel"); setPage("import");
      setNotice(`${questions.length} soal berhasil dibaca. Periksa preview sebelum menyimpan.`);
    } catch (error) {
      setNotice(error.message || "File Excel tidak dapat dibaca.");
    } finally { event.target.value = ""; }
  }
  function saveImported() {
    if (!imported.length) return;
    const quiz = { id: makeId(), title: title.trim() || importName || "Kuis Impor", description: description.trim(), questions: imported, updatedAt: new Date().toISOString() };
    persist([quiz, ...sets]); setImported([]); setNotice(`${quiz.questions.length} soal disimpan ke bank kuis.`); setPage("library");
  }
  function downloadTemplate() {
    const rows = [
      { Pertanyaan: "Ibu kota Indonesia adalah ...", A: "Jakarta", B: "Bandung", C: "Surabaya", D: "Medan", Kunci: "A", Waktu: 20, Poin: 1000 },
      { Pertanyaan: "Hasil 5 x 5 adalah ...", A: "10", B: "15", C: "20", D: "25", Kunci: "D", Waktu: 30, Poin: 1000 }
    ];
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, sheet, "Soal Quiz");
    XLSX.writeFile(book, "template-import-quiz.xlsx");
  }
  function deleteQuiz(id) {
    if (!window.confirm("Hapus kuis ini dari bank kuis di browser ini?")) return;
    persist(sets.filter(s => s.id !== id)); setNotice("Kuis dihapus.");
  }
  function duplicateQuiz(set) {
    persist([{ ...set, id: makeId(), title: `${set.title} (Salinan)` }, ...sets]); setNotice("Kuis berhasil diduplikasi.");
  }
  function startSolo(set) { setPlaying(set); setPlayIndex(0); setPlayAnswers([]); setPage("play"); }
  function answer(value) {
    const next = [...playAnswers, value]; setPlayAnswers(next);
    if (playIndex + 1 < playing.questions.length) setPlayIndex(playIndex + 1);
    else setPage("result");
  }
  const score = playing ? playAnswers.reduce((sum, a, i) => sum + (a === playing.questions[i]?.answer ? 1 : 0), 0) : 0;

  const nav = [
    ["dashboard", LayoutDashboard, "Dashboard"], ["library", BookOpen, "Bank Kuis"],
    ["editor", Plus, "Buat Kuis"], ["import", FileSpreadsheet, "Import Excel"], ["reports", BarChart3, "Laporan"]
  ];
  if (page === "play" && playing) {
    const q = playing.questions[playIndex];
    return <main className="play-screen"><header className="play-header"><button className="icon-button" onClick={() => setPage("library")}><ArrowLeft size={18}/></button><b>QUIZ</b><span>Soal {playIndex + 1}/{playing.questions.length}</span></header><div className="play-progress"><i style={{width: `${((playIndex + 1) / playing.questions.length) * 100}%`}}/></div><section className="play-question"><span className="eyebrow">BELAJAR MANDIRI · {playing.title}</span><h1>{q.question}</h1><div className="play-options">{q.options.map((option, i) => <button key={i} className={`play-option option-${i % 4}`} onClick={() => answer(i)}><b>{String.fromCharCode(65 + i)}</b>{option}</button>)}</div></section></main>;
  }
  if (page === "result" && playing) return <main className="result-screen"><div className="result-box"><div className="result-icon"><Trophy size={38}/></div><span className="eyebrow">SELESAI</span><h1>Hasil {playerName}</h1><div className="big-score">{score}<small>/{playing.questions.length}</small></div><p>{Math.round(score / playing.questions.length * 100)}% jawaban benar</p><button className="btn primary" onClick={() => { setPlaying(null); setPage("dashboard"); }}>Kembali ke dashboard</button></div></main>;

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-logo">Q</span><span>Quiz</span></div>
      <div className="workspace-label">WORKSPACE HOST</div>
      <nav>{nav.map(([id, Icon, label]) => <button key={id} className={page === id ? "nav-active" : ""} onClick={() => id === "editor" ? openNew() : id === "import" ? setPage("import-start") : setPage(id)}><Icon size={18}/>{label}</button>)}</nav>
      <div className="sidebar-tip"><Sparkles size={17}/><b>Belajar lebih seru</b><p>Buat kuis, ajak peserta, dan lihat hasilnya.</p></div>
      <div className="host-profile"><span className="host-avatar">H</span><div><b>Host Quiz</b><small>Workspace lokal</small></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><span className="muted">Workspace / </span><b>{nav.find(n => n[0] === page)?.[2] || (page === "import-start" ? "Import Excel" : page === "editor" ? "Editor Kuis" : page === "import" ? "Preview Import" : "Hasil")}</b></div><span className="local-pill"><i/> Penyimpanan browser</span></header>
      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")}><X size={16}/></button></div>}

      {page === "dashboard" && <>
        <section className="hero-panel"><div><span className="hero-label"><Sparkles size={14}/> PLATFORM KUIS INTERAKTIF</span><h1>Halo, Host!<br/><em>Siap membuat kuis?</em></h1><p>Buat kuis dari awal atau impor soal Excel, lalu siapkan sesi belajar yang seru.</p><div className="hero-buttons"><button className="btn white" onClick={openNew}><Plus size={17}/> Buat kuis</button><button className="btn ghost" onClick={() => setPage("import-start")}><Upload size={17}/> Import Excel</button></div></div><div className="hero-graphic"><div className="graphic-card"><div>QUIZ TIME</div><strong>2 + 2 = ?</strong><span>🟣 3　 🟢 4</span><span>🟠 5　 🔵 6</span></div></div></section>
        <section className="stats-grid"><div className="stat-card"><BookOpen/><span>Total kuis</span><b>{sets.length}</b></div><div className="stat-card"><FileSpreadsheet/><span>Total soal</span><b>{totalQuestions}</b></div><div className="stat-card"><Users/><span>Target peserta live</span><b>50–100</b></div></section>
        <div className="section-title"><div><span className="eyebrow">KOLEKSI TERBARU</span><h2>Bank kuis</h2></div><button className="link-button" onClick={() => setPage("library")}>Lihat semua →</button></div>
        <QuizGrid sets={sets.slice(0, 3)} onEdit={openEdit} onDelete={deleteQuiz} onDuplicate={duplicateQuiz} onPlay={startSolo}/>
      </>}

      {page === "library" && <><div className="page-title"><span className="eyebrow">KOLEKSI MATERI</span><h1>Bank kuis</h1><p>Kelola kuis yang dibuat manual maupun diimpor dari Excel.</p></div><div className="toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari judul kuis..."/></div><button className="btn primary" onClick={openNew}><Plus size={17}/> Buat kuis</button><button className="btn secondary" onClick={() => setPage("import-start")}><Upload size={17}/> Import Excel</button></div><QuizGrid sets={filtered} onEdit={openEdit} onDelete={deleteQuiz} onDuplicate={duplicateQuiz} onPlay={startSolo}/></>}

      {page === "editor" && <><div className="page-title"><span className="eyebrow">PEMBUAT KUIS</span><h1>{editingId ? "Edit kuis" : "Buat kuis baru"}</h1><p>Lengkapi informasi kuis dan tambahkan pertanyaan pilihan ganda.</p></div><section className="editor-panel"><label>Judul kuis<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Contoh: Pengetahuan Umum"/></label><label>Deskripsi<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Keterangan singkat tentang kuis..."/></label><div className="editor-heading"><h2>Daftar pertanyaan ({draft.length})</h2><button className="btn secondary small" onClick={addQuestion}><Plus size={15}/> Tambah soal</button></div>{draft.map((q, qi) => <article className="question-card" key={q.id || qi}><div className="question-card-head"><b>Soal {qi + 1}</b><button className="icon-danger" onClick={() => removeQuestion(qi)} disabled={draft.length === 1}><Trash2 size={16}/></button></div><label>Pertanyaan<textarea value={q.question} onChange={e => updateQuestion(qi, {question: e.target.value})} placeholder="Tulis pertanyaan di sini..."/></label><div className="option-grid">{q.options.map((option, oi) => <label className="option-input" key={oi}><span className={`option-letter letter-${oi % 4}`}>{String.fromCharCode(65 + oi)}</span><input value={option} onChange={e => updateOption(qi, oi, e.target.value)} placeholder={`Pilihan ${String.fromCharCode(65 + oi)}`}/><input className="radio-answer" type="radio" name={`answer-${qi}`} checked={q.answer === oi} onChange={() => updateQuestion(qi, {answer: oi})} title="Tandai sebagai jawaban benar"/></label>)}</div><div className="question-settings"><label><Clock3 size={15}/> Durasi (detik)<input type="number" min="5" max="300" value={q.seconds} onChange={e => updateQuestion(qi, {seconds: Number(e.target.value)})}/></label><label><Trophy size={15}/> Poin<input type="number" min="0" value={q.points} onChange={e => updateQuestion(qi, {points: Number(e.target.value)})}/></label><span className="hint">Pilih lingkaran pada opsi yang merupakan jawaban benar.</span></div></article>)}<div className="editor-actions"><button className="btn secondary" onClick={() => setPage("library")}>Batal</button><button className="btn primary" onClick={saveQuiz}><Save size={17}/> Simpan ke bank kuis</button></div></section></>}

      {page === "import-start" && <><div className="page-title"><span className="eyebrow">IMPORT SOAL</span><h1>Impor dari Excel</h1><p>Unggah file .xlsx atau .xls. Periksa preview sebelum menyimpan ke bank kuis.</p></div><section className="import-panel"><div className="upload-icon"><FileSpreadsheet size={34}/></div><h2>Upload file Excel</h2><p>Gunakan template Quiz agar kolom terbaca dengan benar.</p><input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleImport}/><div className="import-actions"><button className="btn primary" onClick={() => fileRef.current?.click()}><Upload size={17}/> Pilih file Excel</button><button className="btn secondary" onClick={downloadTemplate}><Download size={17}/> Download template</button></div><div className="format-note"><b>Kolom yang didukung</b><p>Pertanyaan, A, B, C, D (opsional E), Kunci, Waktu, Poin.</p><small>Kunci dapat diisi A/B/C/D/E atau nomor indeks mulai dari 0.</small></div></section></>}

      {page === "import" && <><div className="page-title"><span className="eyebrow">PREVIEW IMPORT</span><h1>Periksa soal sebelum disimpan</h1><p>{importName} · {imported.length} pertanyaan berhasil dibaca.</p></div><section className="editor-panel"><label>Judul kuis<input value={title} onChange={e => setTitle(e.target.value)}/></label><label>Deskripsi<textarea value={description} onChange={e => setDescription(e.target.value)}/></label><div className="preview-list">{imported.map((q, i) => <article className="preview-question" key={q.id}><b>{i + 1}. {q.question}</b><div className="preview-options">{q.options.map((o, j) => <span className={j === q.answer ? "is-correct" : ""} key={j}>{String.fromCharCode(65 + j)}. {o} {j === q.answer ? "✓" : ""}</span>)}</div><small>{q.seconds} detik · {q.points} poin</small></article>)}</div><div className="editor-actions"><button className="btn secondary" onClick={() => setPage("import-start")}>Batal</button><button className="btn primary" onClick={saveImported}><Save size={17}/> Simpan {imported.length} soal</button></div></section></>}

      {page === "reports" && <><div className="page-title"><span className="eyebrow">ANALISIS</span><h1>Laporan</h1><p>Ringkasan bank kuis yang tersimpan pada browser ini.</p></div><section className="report-panel"><BarChart3 size={28}/><h2>Belum ada sesi permainan tersimpan</h2><p>Riwayat sesi live dan rekap nilai peserta akan diaktifkan setelah backend multiplayer dan penyimpanan hasil dipasang.</p></section></>}
    </main>
  </div>;
}

function QuizGrid({ sets, onEdit, onDelete, onDuplicate, onPlay }) {
  if (!sets.length) return <div className="empty-state"><BookOpen size={32}/><h3>Belum ada kuis</h3><p>Buat kuis manual atau impor soal dari Excel.</p></div>;
  return <div className="quiz-grid">{sets.map((set, i) => <article className="quiz-card" key={set.id}><div className={`quiz-cover cover-${i % 3}`}><BookOpen size={27}/><span>{set.questions.length} SOAL</span></div><div className="quiz-card-body"><h3>{set.title}</h3><p>{set.description || "Kuis pilihan ganda"} </p><div className="quiz-meta"><span><Clock3 size={14}/> {set.questions.length} pertanyaan</span></div><div className="card-actions"><button className="btn primary small" onClick={() => onPlay(set)}><Play size={14}/> Coba</button><button className="icon-button" title="Edit" onClick={() => onEdit(set)}><Pencil size={15}/></button><button className="icon-button" title="Duplikat" onClick={() => onDuplicate(set)}><Copy size={15}/></button><button className="icon-button danger" title="Hapus" onClick={() => onDelete(set.id)}><Trash2 size={15}/></button></div></div></article>)}</div>;
}
