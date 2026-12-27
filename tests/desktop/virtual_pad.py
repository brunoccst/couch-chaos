"""A virtual controller for the Linux kernel, driven by lines on standard input.

Usage: virtual_pad.py <vendor>:<product>, both in hex. Needs python3-evdev and /dev/uinput.
It looks like an Xbox 360 pad, which is what Steam Input presents to games on a Steam Deck.
"""

import sys
import time

from evdev import AbsInfo, UInput, ecodes as e

BUTTONS = {"a": e.BTN_A, "b": e.BTN_B}
HAT = {"up": (e.ABS_HAT0Y, -1), "down": (e.ABS_HAT0Y, 1), "left": (e.ABS_HAT0X, -1), "right": (e.ABS_HAT0X, 1)}

stick = AbsInfo(value=0, min=-32768, max=32767, fuzz=16, flat=128, resolution=0)
trigger = AbsInfo(value=0, min=0, max=255, fuzz=0, flat=0, resolution=0)
hat = AbsInfo(value=0, min=-1, max=1, fuzz=0, flat=0, resolution=0)

vendor, product = (int(part, 16) for part in sys.argv[1].split(":"))
pad = UInput(
    {
        e.EV_KEY: [e.BTN_A, e.BTN_B, e.BTN_X, e.BTN_Y, e.BTN_TL, e.BTN_TR, e.BTN_SELECT,
                   e.BTN_START, e.BTN_MODE, e.BTN_THUMBL, e.BTN_THUMBR],
        e.EV_ABS: [(e.ABS_X, stick), (e.ABS_Y, stick), (e.ABS_Z, trigger), (e.ABS_RX, stick),
                   (e.ABS_RY, stick), (e.ABS_RZ, trigger), (e.ABS_HAT0X, hat), (e.ABS_HAT0Y, hat)],
    },
    name="Microsoft X-Box 360 pad 0",
    vendor=vendor,
    product=product,
    version=0x110,
    bustype=e.BUS_USB,
)


def send(kind, code, value):
    pad.write(kind, code, value)
    pad.syn()


print("ready", flush=True)
for line in sys.stdin:
    name = line.strip()
    kind, code, value = (e.EV_KEY, BUTTONS[name], 1) if name in BUTTONS else (e.EV_ABS, *HAT[name])
    send(kind, code, value)
    time.sleep(0.15)
    send(kind, code, 0)
    time.sleep(0.15)
    print("ok", flush=True)
pad.close()
