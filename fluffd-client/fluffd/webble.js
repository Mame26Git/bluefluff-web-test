// Furby Connect BLE Service & Characteristic UUIDs
const FURBY_SERVICE_UUID = 'dab91435-b5a1-e29c-b041-bcd562613bde';
const GENERAL_PLUS_WRITE_UUID = 'dab91383-b5a1-e29c-b041-bcd562613bde';
const GENERAL_PLUS_LISTEN_UUID = 'dab91382-b5a1-e29c-b041-bcd562613bde';

let furbyDevice = null;
let gpWriteChar = null;
let idleInterval = null;

async function connectFurby() {
    const statusEl = document.getElementById('ble_status');
    const btnEl = document.getElementById('ble_connect_btn');

    if (!navigator.bluetooth) {
        alert('Web Bluetooth is not supported in this browser. Try Chrome, Edge, or Bluefy (iOS).');
        return;
    }

    try {
        statusEl.textContent = 'Scanning...';
        furbyDevice = await navigator.bluetooth.requestDevice({
            filters: [{ name: 'Furby' }],
            optionalServices: [FURBY_SERVICE_UUID]
        });

        furbyDevice.addEventListener('gattserverdisconnected', onDisconnected);

        statusEl.textContent = 'Connecting...';
        const server = await furbyDevice.gatt.connect();
        const service = await server.getPrimaryService(FURBY_SERVICE_UUID);

        gpWriteChar = await service.getCharacteristic(GENERAL_PLUS_WRITE_UUID);
        const gpListenChar = await service.getCharacteristic(GENERAL_PLUS_LISTEN_UUID);

        await gpListenChar.startNotifications();
        gpListenChar.addEventListener('characteristicvaluechanged', (event) => {
            const data = new Uint8Array(event.target.value.buffer);
            console.log('Furby -> Browser:', data);
        });

        // Keep Furby awake with periodic 0x00 idle heartbeat
        idleInterval = setInterval(() => {
            sendFurbyPacket([0x00]);
        }, 3000);

        statusEl.textContent = 'Connected';
        btnEl.textContent = 'Disconnect Furby';
    } catch (err) {
        console.error('BLE Connection failed:', err);
        statusEl.textContent = 'Disconnected';
    }
}

function onDisconnected() {
    clearInterval(idleInterval);
    gpWriteChar = null;
    document.getElementById('ble_status').textContent = 'Disconnected';
    document.getElementById('ble_connect_btn').textContent = 'Connect Furby';
}

async function sendFurbyPacket(byteArray) {
    if (!gpWriteChar) {
        alert('Please click "Connect Furby" first!');
        return;
    }
    try {
        const buffer = new Uint8Array(byteArray);
        await gpWriteChar.writeValueWithoutResponse(buffer);
    } catch (err) {
        console.error('Failed to send packet:', err);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('ble_connect_btn');
    if (btn) {
        btn.addEventListener('click', () => {
            if (furbyDevice && furbyDevice.gatt.connected) {
                furbyDevice.gatt.disconnect();
            } else {
                connectFurby();
            }
        });
    }
});
document.addEventListener('DOMContentLoaded', () => {
	const sendBtn = document.getElementById('sendbutton');
	if (!sendBtn) return;

	const newSendBtn = sendBtn.cloneNode(true);
	sendBtn.parentNode.replaceChild(newSendBtn, sendBtn);

	newSendBtn.addEventListener('click', async () => {
		const techEl = document.getElementById('commandname_technical');
		const actionType = techEl ? techEl.textContent.trim() : '';

		if (!actionType || actionType === 'none') {
			alert('Select a command on the left first!');
			return;
		}

		const p = {};
		document.querySelectorAll('#params input, #params select').forEach((el) => {
			const key = el.id || el.name || el.getAttribute('data-param');
			if (key) p[key.replace(/^param_/, '')] = el.value;
		});

		const inputs = Array.from(document.querySelectorAll('#params input, #params select')).map(el => el.value);

		let bytes = null;
		let isNordic = false;

		switch (actionType) {
			case 'antenna': {
				const r = p.red !== undefined ? parseInt(p.red) : parseInt(inputs[0]);
				const g = p.green !== undefined ? parseInt(p.green) : parseInt(inputs[1]);
				const b = p.blue !== undefined ? parseInt(p.blue) : parseInt(inputs[2]);
				bytes = [0x14, r || 0, g || 0, b || 0];
				break;
			}
			case 'debug':
				bytes = [0xdb];
				break;
			case 'lcd': {
				const state = p.state !== undefined ? parseInt(p.state) : parseInt(inputs[0]);
				bytes = [0xcd, state || 0];
				break;
			}
			case 'action': {
				const inp = p.input !== undefined ? parseInt(p.input) : parseInt(inputs[0]);
				const idx = p.index !== undefined ? parseInt(p.index) : parseInt(inputs[1]);
				const sub = p.subindex !== undefined ? parseInt(p.subindex) : parseInt(inputs[2]);
				const spec = p.specific !== undefined ? parseInt(p.specific) : parseInt(inputs[3]);
				bytes = [0x13, 0x00, inp || 0, idx || 0, sub || 0, spec || 0];
				break;
			}
			case 'setname': {
				const nm = p.name !== undefined ? parseInt(p.name) : parseInt(inputs[0]);
				bytes = [0x21, nm || 0];
				break;
			}
			case 'custom': {
				const cmdStr = p.cmd !== undefined ? p.cmd : (inputs[0] || '');
				bytes = String(cmdStr).trim().split(/\s+/).map(h => parseInt(h, 16));
				break;
			}
			case 'idle':
				bytes = [0x00];
				break;
			case 'moodmeter': {
				const act = p.action !== undefined ? parseInt(p.action) : parseInt(inputs[0]);
				const typ = p.type !== undefined ? parseInt(p.type) : parseInt(inputs[1]);
				const val = p.value !== undefined ? parseInt(p.value) : parseInt(inputs[2]);
				bytes = [0x23, act || 0, typ || 0, val || 0];
				break;
			}
			case 'nordic_custom': {
				isNordic = true;
				const cmdStr = p.cmd !== undefined ? p.cmd : (inputs[0] || '');
				bytes = String(cmdStr).trim().split(/\s+/).map(h => parseInt(h, 16));
				break;
			}
			case 'nordic_packetack': {
				isNordic = true;
				const st = p.state !== undefined ? parseInt(p.state) : parseInt(inputs[0]);
				bytes = [0x09, st || 0, 0x00];
				break;
			}
			default:
				alert('Command "' + actionType + '" is not supported over Web Bluetooth yet.');
				return;
		}

		if (bytes) {
			if (isNordic) {
				await sendNordicPacket(bytes);
			} else {
				await sendFurbyPacket(bytes);
			}
		}
	});
});
