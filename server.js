const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const API_KEY = process.env.ANTHROPIC_API_KEY;

if (!API_KEY) {
    console.error('ERROR: Falta la variable de entorno ANTHROPIC_API_KEY');
    process.exit(1);
}

app.post('/buscar-recetas', async (req, res) => {
    const { query, mode } = req.body;
    if (!query || !mode) return res.status(400).json({ error: 'Faltan parámetros.' });

    const modeLabel = mode === 'ro' ? 'pastelería/repostería' : 'panadería';
    const prompt = `Busca online y dame 3 recetas de ${modeLabel} relacionadas con "${query}". Devuelve ÚNICAMENTE un JSON válido con esta estructura (sin texto adicional, sin markdown, sin backticks): {"recipes":[{"difficulty":"Fácil","name":"nombre","cat":"categoría","unitWeight":500,"ingredients":[{"name":"ingrediente","percentage":1}],"steps":["paso 1","paso 2","paso 3"],"secret":"tip clave","fundamentals":"fundamento técnico"},{"difficulty":"Intermedio","name":"nombre","cat":"categoría","unitWeight":500,"ingredients":[{"name":"ingrediente","percentage":1}],"steps":["paso 1","paso 2","paso 3"],"secret":"tip clave","fundamentals":"fundamento técnico"},{"difficulty":"Avanzado","name":"nombre","cat":"categoría","unitWeight":500,"ingredients":[{"name":"ingrediente","percentage":1}],"steps":["paso 1","paso 2","paso 3"],"secret":"tip clave","fundamentals":"fundamento técnico"}]}. Reglas: baker's percentage (principal=1), unitWeight en gramos, al menos 3 pasos técnicos.`;

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': API_KEY,
                'anthropic-version': '2023-06-01',
                'anthropic-beta': 'web-search-2025-03-05'
            },
            body: JSON.stringify({
                model: 'claude-opus-4-5',
                max_tokens: 2000,
                tools: [{ type: 'web_search_20250305', name: 'web_search' }],
                messages: [{ role: 'user', content: prompt }]
            })
        });

        if (!response.ok) {
            const err = await response.text();
            console.error('Error API:', err);
            return res.status(502).json({ error: 'Error al contactar la API.' });
        }

        const data = await response.json();
        const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
        const clean = text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(clean);

        if (!parsed.recipes || !Array.isArray(parsed.recipes)) {
            return res.status(502).json({ error: 'Respuesta inesperada de la IA.' });
        }

        res.json(parsed);
    } catch (err) {
        console.error('Error interno:', err.message);
        res.status(500).json({ error: 'Error interno del servidor.' });
    }
});

app.get('/ping', (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Calculin backend en puerto ${PORT}`));
