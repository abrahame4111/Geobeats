"""GeoBeats screenshot + video rig (Android, over adb).

Drives the installed app on a USB-connected phone by React Native testID (uiautomator resource-id), so it does
not depend on pixel coordinates. Saves PNG screenshots and MP4 screen recordings into ./out.

Usage (phone plugged in, USB debugging on, app installed and already logged in):
    python scripts/capture/capture.py shot map            # one screenshot -> out/map.png
    python scripts/capture/capture.py tap open-radio      # tap the element with that testID
    python scripts/capture/capture.py radio-tour          # scripted radio walkthrough: shots + one video
    python scripts/capture/capture.py record 20 demo      # record 20 s -> out/demo.mp4

No secrets are used or stored: log in on the phone yourself beforehand.
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PKG = "live.geobeats.app"
OUT = Path(__file__).parent / "out"
OUT.mkdir(exist_ok=True)


def adb(*args, capture=True, check=True):
    r = subprocess.run(["adb", *args], capture_output=capture, check=check)
    return r.stdout if capture else None


def devices():
    lines = adb("devices").decode().strip().splitlines()[1:]
    return [l.split()[0] for l in lines if l.strip().endswith("device")]


def ui_nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    xml = adb("shell", "cat", "/sdcard/ui.xml").decode("utf-8", "ignore")
    return list(ET.fromstring(xml[xml.index("<"):]).iter("node"))


def center(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    return (x1 + x2) // 2, (y1 + y2) // 2


def find(test_id=None, text=None, timeout=10, exact=False, last=False):
    end = time.time() + timeout
    while time.time() < end:
        hits = []
        for n in ui_nodes():
            rid = n.get("resource-id", "")
            label = (n.get("text", "") + n.get("content-desc", "")).lower()
            rid_short = rid.split("/")[-1]
            if test_id and (
                rid_short == test_id.rstrip("*")
                or (test_id.endswith("*") and rid_short.startswith(test_id[:-1]))
                or n.get("content-desc") == test_id
            ):
                hits.append(n)
            elif text and (label == text.lower() if exact else text.lower() in label) and n.get("class") != "android.widget.EditText":
                hits.append(n)
        if hits:
            return hits[-1] if last else hits[0]
        time.sleep(0.6)
    raise SystemExit(f"not found on screen: {test_id or text}")


def tap(test_id=None, text=None, timeout=10, exact=False, last=False):
    x, y = center(find(test_id, text, timeout, exact, last))
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(1.2)


def type_text(s):
    adb("shell", "input", "text", s.replace(" ", "%s"))
    time.sleep(0.5)


def swipe_up(fraction=0.55):
    w, h = map(int, adb("shell", "wm", "size").decode().split()[-1].split("x"))
    adb("shell", "input", "swipe", str(w // 2), str(int(h * 0.8)), str(w // 2), str(int(h * (0.8 - fraction))), "350")
    time.sleep(0.8)


def end_stream_if_live():
    """Studio screen only: scroll to the End stream button and confirm."""
    for _ in range(6):
        try:
            tap("end-stream", timeout=2)
            for n in ui_nodes():  # the alert's confirm button is a native Button
                if n.get("class") == "android.widget.Button" and n.get("text", "").lower() == "end stream":
                    x, y = center(n)
                    adb("shell", "input", "tap", str(x), str(y))
                    break
            time.sleep(1)
            time.sleep(2)
            adb("shell", "input", "keyevent", "4")  # dismiss the 'Stream ended' alert
            return
        except SystemExit:
            swipe_up()


def back():
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)


def shot(name):
    png = adb("exec-out", "screencap", "-p")
    (OUT / f"{name}.png").write_bytes(png)
    print("saved", OUT / f"{name}.png")


class Recorder:
    """adb screenrecord caps at 180 s per file; one clip per Recorder."""

    def __init__(self, name):
        self.name = name
        self.remote = f"/sdcard/{name}.mp4"
        self.proc = subprocess.Popen(["adb", "shell", "screenrecord", "--bit-rate", "8000000", self.remote])
        time.sleep(1)

    def stop(self):
        adb("shell", "pkill", "-2", "screenrecord", check=False)
        self.proc.wait(timeout=15)
        time.sleep(1.5)  # let the mp4 finish writing
        adb("pull", self.remote, str(OUT / f"{self.name}.mp4"))
        adb("shell", "rm", self.remote, check=False)
        print("saved", OUT / f"{self.name}.mp4")


def launch():
    adb("shell", "am", "force-stop", PKG)  # cold start so we always begin on the map
    time.sleep(1)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(10)


def prepare():
    # Clean status bar for screenshots (demo mode), screen kept on.
    adb("shell", "settings", "put", "global", "sysui_demo_allowed", "1", check=False)
    for cmd in (
        ["clock", "-e", "hhmm", "0941"],
        ["battery", "-e", "level", "100", "-e", "plugged", "false"],
        ["network", "-e", "wifi", "show", "-e", "level", "4"],
        ["notifications", "-e", "visible", "false"],
    ):
        adb("shell", "am", "broadcast", "-a", "com.android.systemui.demo", "-e", "command", *cmd, check=False)
    adb("shell", "svc", "power", "stayon", "true", check=False)


def radio_tour():
    """Map -> Radio list -> create a station -> studio -> go live -> add a song -> chat. Screenshots + one video."""
    prepare()
    launch()
    shot("01-map")
    rec = Recorder("radio-tour")
    try:
        tap("open-radio")
        time.sleep(1.5)
        shot("02-radio-list")
        tap("create-station-btn")
        tap("station-name")
        type_text("Midnight Drive FM")
        adb("shell", "input", "keyevent", "111")  # close keyboard
        time.sleep(0.8)
        shot("03-create-station")
        tap("create-station-submit")
        time.sleep(2.5)
        shot("04-studio-setup")
        tap("studio-search")
        type_text("daft punk")
        time.sleep(3)
        shot("05-studio-search")
        tap(text="Daft Punk")  # first search result row adds it to the queue
        tap("stream-title")
        type_text("Friday night warm up")
        adb("shell", "input", "keyevent", "111")
        time.sleep(0.8)
        shot("06-studio-ready")
        tap("go-live")
        time.sleep(4)
        shot("07-studio-live")
        tap("end-stream")
        time.sleep(1)
        shot("08-end-stream-dialog")
        tap(text="Keep streaming")
    finally:
        rec.stop()


def hide_keyboard():
    out = adb("shell", "dumpsys", "input_method").decode("utf-8", "ignore")
    if "mInputShown=true" in out:
        adb("shell", "input", "keyevent", "4")
        time.sleep(0.8)


def clear_field():
    adb("shell", "input", "keycode", "KEYCODE_MOVE_END")
    for _ in range(30):
        adb("shell", "input", "keyevent", "67")


def tap_first_result_below(test_id):
    """Tap the first search-result row under the given field (rows are ~140 px tall; aim at the middle of the first)."""
    field = find(test_id)
    bottom = int(re.findall(r"\d+", field.get("bounds"))[3])
    time.sleep(4.5)  # let the search finish
    hide_keyboard()  # a tap while the keyboard is open only dismisses it
    adb("shell", "input", "tap", "400", str(bottom + 90))
    time.sleep(1.5)


def studio_tour():
    """Existing offline station -> studio -> queue songs -> go live -> chat -> radio list -> end."""
    prepare()
    launch()
    rec = Recorder("studio-tour")
    try:
        tap("open-radio")
        time.sleep(2)
        shot("10-radio-list-mine")
        tap("station-*")
        time.sleep(2.5)
        for term in ("levitating", "starboy", "voyager"):
            tap("studio-search")
            type_text(term)
            tap_first_result_below("studio-search")  # the app clears the field itself after adding
        hide_keyboard()
        tap("stream-title")
        type_text("Friday night warm up")
        hide_keyboard()
        shot("11-studio-queue")
        tap("go-live")
        time.sleep(8)
        shot("12-studio-live-now-playing")
        # While live the screen animates constantly, so uiautomator dumps go stale: use fixed coordinates
        # (1084x2412 px phone; positions come from the live studio layout with a track playing).
        adb("shell", "input", "tap", "797", "1262")  # "Live chat" tab
        time.sleep(1.2)
        adb("shell", "input", "tap", "400", "1505")  # message box
        type_text("Lets%sgo%s")
        adb("shell", "input", "keyevent", "66")  # enter = send
        time.sleep(4.5)  # chat polls every 3 s
        hide_keyboard()
        shot("13-studio-chat")
        back()
        time.sleep(2.5)
        shot("14-radio-list-live")
        tap("station-*")
        time.sleep(2)
        end_stream_if_live()
    finally:
        rec.stop()


def main():
    if not devices():
        raise SystemExit("No phone found. Plug it in, enable USB debugging, accept the prompt, then retry.")
    cmd, *a = sys.argv[1:] or ["help"]
    if cmd == "shot":
        shot(a[0])
    elif cmd == "tap":
        tap(a[0])
    elif cmd == "record":
        r = Recorder(a[1])
        time.sleep(float(a[0]))
        r.stop()
    elif cmd == "end":
        end_stream_if_live()
    elif cmd == "studio-tour":
        studio_tour()
    elif cmd == "radio-tour":
        radio_tour()
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
