const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    delay, 
    makeCacheableSignalKeyStore,
    DisconnectReason,
    browse
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static('public')); // Kwa ajili ya website (HTML)

async function startHasheemBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    
    const sock = makeWASocket({
        logger: pino({ level: "silent" }),
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" })),
        },
        browser: ["jampan TZ", "Chrome", "20.0.0"],
        printQRInTerminal: false
    });

    // API ya kupata Pairing Code kutoka kwenye Website
    app.get('/get-code', async (req, res) => {
        let num = req.query.number;
        if (!num) return res.status(400).json({ error: "Weka namba!" });
        try {
            let code = await sock.requestPairingCode(num);
            res.json({ code: code });
        } catch {
            res.status(500).json({ error: "Server Error" });
        }
    });

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startHasheemBot();
        } else if (connection === 'open') {
            console.log('jampan TZ Bot is Active! ✅');
            // Auto Join Group
            await sock.groupAcceptInvite("LengoLakoHapa").catch(() => null);
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const jid = msg.key.remoteJid;

        // 1. Auto Status View & React
        if (jid === 'status@broadcast') {
            await sock.readMessages([msg.key]);
            await sock.sendMessage(jid, { react: { text: "🔥", key: msg.key } }, { statusJidList: [msg.key.participant] });
        }

        // 2. Auto Typing
        await sock.sendPresenceUpdate('composing', jid);

        // 3. Channel Forwarding (Umakini: Badili ID baada ya kuipata)
        const channelJid = "120363390254354678@newsletter"; 
        if (jid === channelJid) {
            // Forward kwenda kwenye Group/Namba yako
            // Badili 'TARGET_JID' na namba yako au group ID
            await sock.copyNForward("255674229015@s.whatsapp.net", msg, true);
        }
    });

    sock.ev.on('creds.update', saveCreds);
}

app.listen(PORT, () => {
    console.log(`Website ipo hewani: Port ${PORT}`);
    startHasheemBot();
});
