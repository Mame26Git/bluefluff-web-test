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
window.fetch
