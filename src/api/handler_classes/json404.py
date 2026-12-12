import fastsimdjson
from tornado.web import RequestHandler


class Error404Handler(RequestHandler):
    def get(self) -> None:
        self.post()

    def post(self) -> None:
        self.set_status(404)
        self.write(
            fastsimdjson.dumpb({"error": {"tl_key": "http_404", "text": "404 Not Found"}})
        )
        self.finish()
