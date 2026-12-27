const FURBY_COMMANDS = {
	antenna: {
		name: "Antenna Color",
		desc: "Sets the RGB color of the Furby Connect antenna LED.",
		params: [
			{ id: "red", label: "Red (0-255)", type: "number", default: 255 },
			{ id: "green", label: "Green (0-255)", type: "number", default: 0 },
			{ id: "blue", label: "Blue (0-255)", type: "number", default: 0 }
		]
	},
	action: {
		name: "Trigger Action",
		desc: "Plays a specific Furby animation / sound sequence.",
		params: [
			{ id: "input", label: "Input", type: "number", default: 0 },
			{ id: "index", label: "Index", type: "number", default: 0 },
			{ id: "subindex", label: "Subindex", type: "number", default: 0 },
			{ id: "specific", label: "Specific", type: "number", default: 0 }
		]
	},
	lcd: {
		name: "LCD Backlight",
		desc: "Turns the Furby eye LCD backlight on (1) or off (0).",
		params: [
			{ id: "state", label: "State (1 = On, 0 = Off)", type: "number", default: 1 }
		]
	},
	moodmeter: {
		name: "Mood Meter",
		desc: "Modifies Furby mood meter values (action, type, value).",
		params: [
			{ id: "action", label: "Action", type: "number", default: 1 },
			{ id: "type", label: "Type", type: "number", default: 0 },
			{ id: "value", label: "Value", type: "number", default: 50 }
		]
	},
	setname: {
		name: "Set Furby Name",
		desc: "Sets the Furby's internal name ID (0-127).",
		params: [
			{ id: "name", label: "Name ID (0-127)", type: "number", default: 0 }
		]
	},
	custom: {
		name: "Custom GP Command",
		desc: "Sends raw space-separated hex bytes to the GeneralPlus write characteristic.",
		params: [
			{ id: "cmd", label: "Hex Bytes (e.g. 14 ff 00 00)", type: "text", default: "14 00 ff 00" }
		]
	},
	nordic_custom: {
		name: "Custom Nordic Command",
		desc: "Sends raw space-separated hex bytes to the Nordic BLE characteristic.",
		params: [
			{ id: "cmd", label: "Hex Bytes (e.g. 09 01 00)", type: "text", default: "09 01 00" }
		]
	},
	debug: {
		name: "Debug Menu",
		desc: "Cycles through the Furby LCD debug screens.",
		params: []
	},
	idle: {
		name: "Idle Keepalive",
		desc: "Sends a 0x00 idle heartbeat packet to keep Furby awake.",
		params: []
	}
};

let currentCommandKey = null;

$(document).ready(function () {
	const $actions = $("#actions");
	$actions.empty();

	Object.keys(FURBY_COMMANDS).forEach(function (key) {
		const cmd = FURBY_COMMANDS[key];
		const $item = $('<div class="action"></div>')
			.append($('<span class="actiontitle"></span>').text(cmd.name))
			.on("click", function () {
				$(".action").removeClass("selected");
				$(this).addClass("selected");
				loadCommand(key);
			});
		$actions.append($item);
	});

	// Load the first command automatically so the right panel isn't blank
	loadCommand("antenna");
	$(".action").first().addClass("selected");
});

function loadCommand(key) {
	const cmd = FURBY_COMMANDS[key];
	if (!cmd) return;
	currentCommandKey = key;

	$("#commandname_readable").text(cmd.name);
	$("#commandname_technical").text(key);
	$("#command_desc").text(cmd.desc);

	const $params = $("#params");
	$params.empty();

	if (!cmd.params || cmd.params.length === 0) {
		$("#noparams").show();
	} else {
		$("#noparams").hide();
		cmd.params.forEach(function (p) {
			const $row = $('<div class="param"></div>');
			$row.append($('<span class="paramname"></span>').text(p.label + ": "));
			const $input = $('<input>')
				.attr("type", p.type || "text")
				.attr("id", "param_" + p.id)
				.val(p.default !== undefined ? p.default : "");
			$row.append($input);
			$params.append($row);
		});
	}
}
