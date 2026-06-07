// app.js - Lógica para compartir archivos por WiFi

let peerConnection = null;
let dataChannel = null;
let currentFile = null;
let isSender = false;
let remotePeerId = null;

// Elementos del DOM
const fileArea = document.getElementById('fileArea');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const sendBtn = document.getElementById('sendBtn');
const statusDiv = document.getElementById('status');
const deviceStatus = document.getElementById('deviceStatus');
const progressBar = document.getElementById('progressBar');
const progressFill = document.querySelector('.progress-fill');

// Función para mostrar mensajes de estado
function showStatus(message, type = 'info') {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
    statusDiv.style.display = 'block';
    
    setTimeout(() => {
        if (statusDiv.style.display !== 'none') {
            statusDiv.style.display = 'none';
        }
    }, 3000);
}

// Función para actualizar el estado del dispositivo
function updateDeviceStatus(text) {
    deviceStatus.innerHTML = text;
}

// Función para seleccionar archivo
function setupFileSelection() {
    fileArea.addEventListener('click', () => {
        fileInput.click();
    });
    
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            currentFile = file;
            fileInfo.style.display = 'block';
            fileInfo.innerHTML = `📄 ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
            sendBtn.disabled = !remotePeerId;
            if (remotePeerId) {
                showStatus('✅ Archivo listo para enviar', 'success');
            } else {
                showStatus('⚠️ Esperando a que se conecte otro dispositivo', 'warning');
            }
        }
    });
}

// Función para crear conexión WebRTC
async function createPeerConnection() {
    // Servidores STUN para ayudar a conectar dispositivos
    const configuration = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
        ]
    };
    
    peerConnection = new RTCPeerConnection(configuration);
    
    // Configurar canal de datos
    dataChannel = peerConnection.createDataChannel('fileTransfer');
    
    dataChannel.onopen = () => {
        updateDeviceStatus('✅ Conectado! Puedes enviar archivos');
        showStatus('🔗 Conexión establecida!', 'success');
        sendBtn.disabled = !currentFile;
        progressBar.style.display = 'none';
    };
    
    dataChannel.onclose = () => {
        updateDeviceStatus('❌ Desconectado. Recarga la página para reconectar');
        sendBtn.disabled = true;
        showStatus('Conexión cerrada', 'error');
    };
    
    dataChannel.onerror = (error) => {
        console.error('Error en canal:', error);
        showStatus('Error de conexión', 'error');
    };
    
    // Recibir archivos
    dataChannel.onmessage = async (event) => {
        if (typeof event.data === 'string') {
            // Es un mensaje JSON con metadatos del archivo
            const metadata = JSON.parse(event.data);
            if (metadata.type === 'file-info') {
                showStatus(`📥 Recibiendo: ${metadata.name} (${(metadata.size / 1024 / 1024).toFixed(2)} MB)`, 'info');
                progressBar.style.display = 'block';
            }
        } else if (event.data instanceof Blob) {
            // Es el archivo real
            const url = URL.createObjectURL(event.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'archivo_recibido';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            progressBar.style.display = 'none';
            showStatus('✅ Archivo recibido!', 'success');
        }
    };
    
    peerConnection.ondatachannel = (event) => {
        dataChannel = event.channel;
        updateDeviceStatus('✅ Dispositivo conectado (receptor)');
        sendBtn.disabled = true;
    };
    
    // Manejar candidatos ICE
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            console.log('Nuevo candidato ICE:', event.candidate);
        }
    };
    
    peerConnection.onconnectionstatechange = () => {
        console.log('Estado de conexión:', peerConnection.connectionState);
        if (peerConnection.connectionState === 'connected') {
            updateDeviceStatus('✅ Conectado correctamente');
        } else if (peerConnection.connectionState === 'failed') {
            updateDeviceStatus('❌ Error de conexión. Asegúrate de estar en el mismo WiFi');
            showStatus('No se pudo conectar. Revisa que ambos estén en la misma red WiFi', 'error');
        }
    };
    
    return peerConnection;
}

// Función para crear oferta (el dispositivo que inicia)
async function createOffer() {
    try {
        await createPeerConnection();
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        
        // Mostrar la oferta para copiar (en una app real usarías WebSocket)
        const offerJSON = JSON.stringify(offer);
        updateDeviceStatus(`📋 Copia este código y pégalo en el otro dispositivo`);
        
        // Crear un área de texto con la oferta
        const textarea = document.createElement('textarea');
        textarea.value = offerJSON;
        textarea.style.width = '100%';
        textarea.style.height = '100px';
        textarea.style.margin = '10px 0';
        textarea.style.padding = '8px';
        textarea.style.fontFamily = 'monospace';
        textarea.style.fontSize = '10px';
        
        const copyBtn = document.createElement('button');
        copyBtn.textContent = '📋 Copiar código';
        copyBtn.style.marginTop = '5px';
        copyBtn.style.width = 'auto';
        copyBtn.onclick = () => {
            textarea.select();
            document.execCommand('copy');
            showStatus('Código copiado! Pégale en el otro dispositivo', 'success');
        };
        
        deviceStatus.innerHTML = '';
        deviceStatus.appendChild(textarea);
        deviceStatus.appendChild(copyBtn);
        
        return offerJSON;
    } catch (error) {
        console.error('Error creando oferta:', error);
        showStatus('Error creando conexión: ' + error.message, 'error');
    }
}

// Función para responder con respuesta (el otro dispositivo)
async function answerWithOffer(offerJSON) {
    try {
        await createPeerConnection();
        const offer = JSON.parse(offerJSON);
        await peerConnection.setRemoteDescription(offer);
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        
        // Mostrar la respuesta
        const answerJSON = JSON.stringify(answer);
        updateDeviceStatus(`📋 Copia esta respuesta y pégala en el primer dispositivo`);
        
        const textarea = document.createElement('textarea');
        textarea.value = answerJSON;
        textarea.style.width = '100%';
        textarea.style.height = '100px';
        textarea.style.margin = '10px 0';
        textarea.style.padding = '8px';
        
        const copyBtn = document.createElement('button');
        copyBtn.textContent = '📋 Copiar respuesta';
        copyBtn.style.width = 'auto';
        copyBtn.onclick = () => {
            textarea.select();
            document.execCommand('copy');
            showStatus('Respuesta copiada!', 'success');
        };
        
        deviceStatus.innerHTML = '';
        deviceStatus.appendChild(textarea);
        deviceStatus.appendChild(copyBtn);
        
        return answerJSON;
    } catch (error) {
        console.error('Error creando respuesta:', error);
        showStatus('Error: ' + error.message, 'error');
    }
}

// Función para completar conexión (el primero después de recibir respuesta)
async function completeConnection(answerJSON) {
    try {
        const answer = JSON.parse(answerJSON);
        await peerConnection.setRemoteDescription(answer);
        updateDeviceStatus('✅ Conectado! Ya puedes enviar archivos');
        showStatus('¡Conexión completada!', 'success');
        sendBtn.disabled = !currentFile;
    } catch (error) {
        console.error('Error completando conexión:', error);
        showStatus('Error al conectar: ' + error.message, 'error');
    }
}

// Función para enviar archivo
async function sendFile() {
    if (!dataChannel || dataChannel.readyState !== 'open') {
        showStatus('No hay conexión activa', 'error');
        return;
    }
    
    if (!currentFile) {
        showStatus('Selecciona un archivo primero', 'warning');
        return;
    }
    
    try {
        // Enviar metadata primero
        const metadata = {
            type: 'file-info',
            name: currentFile.name,
            size: currentFile.size,
            type: currentFile.type
        };
        dataChannel.send(JSON.stringify(metadata));
        
        // Enviar el archivo
        dataChannel.send(currentFile);
        
        showStatus(`✅ Enviando ${currentFile.name}...`, 'success');
        
        // Limpiar después del envío
        currentFile = null;
        fileInfo.style.display = 'none';
        sendBtn.disabled = true;
        
    } catch (error) {
        console.error('Error enviando archivo:', error);
        showStatus('Error al enviar: ' + error.message, 'error');
    }
}

// Función principal - preguntar qué modo usar
function init() {
    setupFileSelection();
    
    // Preguntar si quieres ser el que inicia o el que recibe
    const card = document.querySelector('.card');
    const modeDiv = document.createElement('div');
    modeDiv.className = 'device-info';
    modeDiv.style.marginBottom = '15px';
    modeDiv.innerHTML = `
        <strong>🔌 Modo de conexión:</strong><br><br>
        <button id="initiatorBtn" style="background: #28a745; margin-bottom: 10px;">🎯 Quiero ENVIAR archivos (Crear oferta)</button>
        <button id="receiverBtn" style="background: #17a2b8;">📥 Quiero RECIBIR archivos (Esperar oferta)</button>
    `;
    
    card.insertBefore(modeDiv, card.children[1]);
    
    document.getElementById('initiatorBtn').onclick = async () => {
        modeDiv.style.display = 'none';
        await createOffer();
        
        // Agregar input para pegar la respuesta
        const responseDiv = document.createElement('div');
        responseDiv.className = 'device-info';
        responseDiv.innerHTML = `
            <strong>📨 Pega la respuesta del otro dispositivo:</strong>
            <textarea id="answerInput" placeholder="Pega aquí la respuesta..." style="width:100%; margin:10px 0; padding:8px; border-radius:8px; border:1px solid #ddd;"></textarea>
            <button id="completeBtn">🔗 Completar conexión</button>
        `;
        deviceStatus.parentNode.insertBefore(responseDiv, deviceStatus.nextSibling);
        
        document.getElementById('completeBtn').onclick = async () => {
            const answer = document.getElementById('answerInput').value;
            if (answer) {
                await completeConnection(answer);
                responseDiv.remove();
            } else {
                showStatus('Pega la respuesta primero', 'warning');
            }
        };
    };
    
    document.getElementById('receiverBtn').onclick = async () => {
        modeDiv.style.display = 'none';
        
        // Crear área para pegar la oferta
        const offerDiv = document.createElement('div');
        offerDiv.className = 'device-info';
        offerDiv.innerHTML = `
            <strong>📨 Pega la oferta del otro dispositivo:</strong>
            <textarea id="offerInput" placeholder="Pega aquí la oferta..." style="width:100%; margin:10px 0; padding:8px; border-radius:8px; border:1px solid #ddd;"></textarea>
            <button id="answerBtn">📤 Generar respuesta</button>
        `;
        deviceStatus.parentNode.insertBefore(offerDiv, deviceStatus.nextSibling);
        
        document.getElementById('answerBtn').onclick = async () => {
            const offer = document.getElementById('offerInput').value;
            if (offer) {
                await answerWithOffer(offer);
                offerDiv.remove();
            } else {
                showStatus('Pega la oferta primero', 'warning');
            }
        };
    };
    
    sendBtn.onclick = sendFile;
}

// Iniciar cuando la página cargue
window.onload = init;