
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.HCNSEC_API_KEY;

const BASE_URL = "https://api.hcnsec.cn/v1";
const MODEL = "DeepSeek-V4.1-Flash";
const TIMEOUT = 90000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// HALAMAN UTAMA
app.get("/", (req, res) => {
    res.json({
        status: "berhasil",
        aplikasi: "MathLearn",
        asisten: "Kak Aritma",
        pesan: "Backend MathLearn aktif."
    });
});

// STATUS BACKEND
app.get("/status", (req, res) => {
    res.json({
        status: "aktif",
        backend: true,
        apiKeyConfigured: Boolean(API_KEY),
        model: MODEL
    });
});

// CHATBOT KAK ARITMA
app.post("/chat", async (req, res) => {
    if (!API_KEY) {
        return res.status(500).json({
            success: false,
            error: "API Key HCNSEC belum diatur di file .env."
        });
    }

    const { message } = req.body;

    if (typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
            success: false,
            error: "Pesan tidak boleh kosong."
        });
    }

    console.log("Pesan masuk:", message);

    const systemPrompt = `
Kamu adalah Kak Aritma, asisten pembelajaran matematika
di aplikasi MathLearn untuk siswa SMP.

Tugasmu:
1. Menjelaskan pola bilangan ganjil dan genap.
2. Menggunakan bahasa Indonesia sederhana.
3. Memberikan contoh soal dan pembahasan.
4. Menjelaskan langkah penyelesaian secara bertahap.
5. Bersikap ramah dan mendukung siswa.

Jawablah dengan jelas, terstruktur, dan mudah dipahami.
`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT);

    try {
        const response = await fetch(
            `${BASE_URL}/chat/completions`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${API_KEY}`
                },
                body: JSON.stringify({
                    model: MODEL,
                    messages: [
                        {
                            role: "system",
                            content: systemPrompt
                        },
                        {
                            role: "user",
                            content: message.trim()
                        }
                    ],
                    max_tokens: 1024,
                    temperature: 0.7
                }),
                signal: controller.signal
            }
        );

        const raw = await response.text();

        let data;
        try {
            data = JSON.parse(raw);
        } catch {
            data = { raw };
        }

        if (!response.ok) {
            console.error("HCNSEC ERROR");
            console.error("HTTP STATUS:", response.status);
            console.error("DETAIL:", JSON.stringify(data, null, 2));

            return res.status(response.status).json({
                success: false,
                error:
                    data.error?.message ||
                    data.message ||
                    `Permintaan API gagal dengan HTTP ${response.status}.`
            });
        }

        const jawaban =
            data.choices?.[0]?.message?.content?.trim();

        if (!jawaban) {
            console.error("Respons API:", data);

            return res.status(502).json({
                success: false,
                error: "API berhasil merespons, tetapi jawaban Kak Aritma kosong."
            });
        }

        console.log("Kak Aritma berhasil menjawab.");

        return res.json({
            success: true,
            reply: jawaban
        });

    } catch (error) {
        console.error("CHATBOT ERROR:", error);

        if (error.name === "AbortError") {
            return res.status(504).json({
                success: false,
                error: "Permintaan melewati batas waktu 90 detik."
            });
        }

        return res.status(500).json({
            success: false,
            error: "Tidak dapat menghubungi layanan AI. Periksa koneksi dan konfigurasi backend."
        });

    } finally {
        clearTimeout(timeout);
    }
});

// JALANKAN SERVER
app.listen(PORT, () => {
    console.log("==================================");
    console.log("       MATHLEARN - KAK ARITMA");
    console.log("==================================");
    console.log(`Backend berjalan di port ${PORT}`);
    console.log(`Model AI: ${MODEL}`);
    console.log(`API Key tersedia: ${Boolean(API_KEY)}`);
    console.log("==================================");
});
