# Quiz — MVP aplikasi kuis interaktif

Aplikasi React + Vite dengan tampilan modern. MVP menyediakan:
- Belajar mandiri dengan timer, penilaian otomatis, dan hasil.
- Mode Live Quiz berupa pembuatan PIN room (demo lokal).
- Bank kuis dan editor untuk membuat pertanyaan pilihan ganda.
- Penyimpanan bank kuis di browser (`localStorage`).

## Menjalankan di komputer

Butuh Node.js versi 18 atau lebih baru.

```bash
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite (biasanya http://localhost:5173).

Untuk memastikan siap deploy:

```bash
npm run build
npm run preview
```

## Deploy ke GitHub dan Vercel

1. Buat repository baru bernama `quiz` di GitHub.
2. Ekstrak ZIP proyek ini.
3. Upload seluruh isi folder proyek ke repository (pastikan `package.json` berada di root).
4. Buka Vercel, pilih **Add New → Project**, lalu import repository `quiz`.
5. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
6. Klik Deploy.

## Catatan penting tentang Live Quiz

Mode Live pada paket ini masih berupa **demo lokal**. PIN room dapat dibuat dan ditampilkan, tetapi peserta dari perangkat berbeda belum tersinkronisasi. Untuk multiplayer sungguhan, tambahkan Supabase:
- Buat project di Supabase.
- Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di environment Vercel.
- Buat tabel `rooms`, `participants`, `questions`, dan `answers`, aktifkan Realtime, serta atur Row Level Security.
- Implementasikan sinkronisasi host/peserta dan validasi jawaban di server.

Jangan pernah menaruh `service_role` key di frontend. Gunakan hanya anon/publishable key dengan RLS yang benar.

## Struktur

```text
quiz/
├── index.html
├── package.json
├── .env.example
├── .gitignore
├── README.md
└── src/
    ├── App.jsx
    ├── main.jsx
    └── style.css
```
