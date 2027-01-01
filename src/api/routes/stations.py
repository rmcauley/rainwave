from typing import cast

from api import rainwave_typeddicts
from api.handle_url import handle_api_url
from api.rainwave_return_key_to_open_api import RainwaveResponseKey
from api.handler_classes.api_handler import APIHandler
from api.helpers.public_relays import api_relays
from api.routes.tune_in import get_stream_filename
from common import config, stations


@handle_api_url("stations")
class StationsRequest(APIHandler):
    description = "Get information about all available stations."
    allow_get = True
    auth_required = False

    @property
    def return_name(self) -> RainwaveResponseKey:
        return "stations"

    sid_required = False
    allow_cors = True

    async def post(self) -> None:
        station_list: rainwave_typeddicts.Stations = []
        for station_id in stations.station_ids:
            station_list.append(
                {
                    "id": station_id,
                    "name": stations.station_id_friendly[station_id],
                    "description": self.locale.translate(
                        cast(
                            rainwave_typeddicts.TranslationKey,
                            "station_description_id_%s" % station_id,
                        )
                    ),
                    "stream": get_stream_filename(station_id, user=self.optional_user),
                    "relays": api_relays[station_id],
                    "key": config.stations[station_id]["stream_filename"],
                }
            )
        self.response["stations"] = station_list
