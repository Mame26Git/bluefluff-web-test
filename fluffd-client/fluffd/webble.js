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
document.addEventListener('click', async (e) => {
	const sendBtn = e.target.closest('#sendbutton');
	if (!sendBtn) return;

	e.preventDefault();
	e.stopImmediatePropagation();

	const techEl = document.getElementById('commandname_technical');
	const actionType = techEl ? techEl.textContent.trim() : '';

	if (!actionType || actionType === 'none') {
		alert('Select a command on the left first!');
		return;
	}

	const inputs = Array.from(document.querySelectorAll('#params input, #params select')).map(el => el.value);
	let bytes = null;
	let isNordic = false;

	switch (actionType) {
		case 'antenna':
			bytes = [0x14, parseInt(inputs[0]) || 0, parseInt(inputs[1]) || 0, parseInt(inputs[2]) || 0];
			break;
		case 'debug':
			bytes = [0xdb];
			break;
		case 'lcd':
			bytes = [0xcd, parseInt(inputs[0]) || 0];
			break;
		case 'action':
			bytes = [0x13, 0x00, parseInt(inputs[0]) || 0, parseInt(inputs[1]) || 0, parseInt(inputs[2]) || 0, parseInt(inputs[3]) || 0];
			break;
		case 'setname':
			bytes = [0x21, parseInt(inputs[0]) || 0];
			break;
		case 'custom':
			bytes = String(inputs[0] || '').trim().split(/\s+/).map(h => parseInt(h, 16));
			break;
		case 'idle':
			bytes = [0x00];
			break;
		case 'moodmeter':
			bytes = [0x23, parseInt(inputs[0]) || 0, parseInt(inputs[1]) || 0, parseInt(inputs[2]) || 0];
			break;
					case 'setname': {
			const nameId = Math.min(128, Math.max(0, parseInt(inputs[0]) || 0));
			await sendFurbyPacket([0x21, nameId]);
			await new Promise(r => setTimeout(r, 300));
			bytes = [0x13, 0x00, 33, 0, 0, nameId];
			break;
					}
			
			
		
		case 'nordic_packetack':
			isNordic = true;
			bytes = [0x09, parseInt(inputs[0]) || 0, 0x00];
			break;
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
}, true);

