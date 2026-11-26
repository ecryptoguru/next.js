import argparse
from html.parser import HTMLParser
import os, pathlib, signal, socket, subprocess, time, urllib.request, uuid


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.inputs = []
        self.inform = False
        self.output = ""
        self.inside_output = False
        self.action = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append(tag)
        if tag == "form":
            self.inform = True
            self.action = attrs.get("action", "")
        if tag == "input" and self.inform and attrs.get("name"):
            self.inputs.append((attrs["name"], attrs.get("value", "")))
        if tag == "output":
            self.inside_output = True

    def handle_endtag(self, tag):
        if tag == "form":
            self.inform = False
        if tag == "output":
            self.inside_output = False

    def handle_data(self, data):
        if self.inside_output:
            self.output += data


parser = argparse.ArgumentParser(
    description="Check a native POST without running client JavaScript."
)
parser.add_argument(
    "--expect", choices=("missing-document", "updated-document"), required=True
)
expected = parser.parse_args().expect
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
base = "http://127.0.0.1:" + str(port)
url = base + "/test"
with open("server.log", "w") as log:
    proc = subprocess.Popen(
        [
            "node",
            "node_modules/next/dist/bin/next",
            "start",
            "-H",
            "127.0.0.1",
            "-p",
            str(port),
        ],
        env={**os.environ, "NEXT_TELEMETRY_DISABLED": "1"},
        stdout=log,
        stderr=log,
        start_new_session=True,
    )
    try:
        for _ in range(80):
            try:
                with urllib.request.urlopen(url, timeout=5) as r:
                    html = r.read().decode()
                break
            except OSError:
                if proc.poll() is not None:
                    raise
                time.sleep(0.15)
        else:
            raise TimeoutError("server not ready")
        form = Page()
        form.feed(html)
        assert (
            form.output == "Count: 0"
            and len(form.inputs) > 1
            and form.action in ("", "/test")
        ), (form.output, form.action)
        b = "----" + uuid.uuid4().hex
        data = (
            "".join(
                "--"
                + b
                + '\r\nContent-Disposition: form-data; name="'
                + name
                + '"\r\n\r\n'
                + value
                + "\r\n"
                for name, value in form.inputs
            )
            + "--"
            + b
            + "--\r\n"
        )
        req = urllib.request.Request(
            url,
            data=data.encode(),
            headers={
                "Content-Type": "multipart/form-data; boundary=" + b,
                "Origin": base,
                "Accept": "text/html",
            },
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            reply = resp.read().decode()
            print(
                "POST status",
                resp.status,
                "content-type",
                resp.headers.get("Content-Type"),
            )
        after = Page()
        after.feed(reply)
        print(
            "GET visible:",
            form.output,
            "POST html/body:",
            "html" in after.tags,
            "body" in after.tags,
            "POST visible count:",
            repr(after.output),
            "action ran:",
            "FORM_FIXTURE_RAN test" in pathlib.Path("server.log").read_text(),
            "POST unique tags:",
            sorted(set(after.tags)),
        )
        assert (
            resp.status == 200
            and "FORM_FIXTURE_RAN test" in pathlib.Path("server.log").read_text()
        ), "The action did not complete"
        expected_response = (
            (False, False, "")
            if expected == "missing-document"
            else (True, True, "Count: 1")
        )
        actual = ("html" in after.tags, "body" in after.tags, after.output)
        assert actual == expected_response, (actual, expected_response)
    finally:
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        proc.wait(timeout=5)
