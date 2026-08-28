from app.schemas.routebase import BoundsBox
from app.services.routebase import RoutebaseService


def test_build_bounds_filter():
    # A normal, non-wrapping box: passed straight through as a GeoJSON polygon.
    query_filter = RoutebaseService.build_bounds_filter(BoundsBox(sw_lat=49.0, sw_lng=18.0, ne_lat=51.0, ne_lng=21.0))
    assert query_filter == {
        "location": {
            "$geoWithin": {
                "$geometry": {
                    "type": "Polygon",
                    "coordinates": [[
                        [18.0, 49.0], [21.0, 49.0], [21.0, 51.0], [18.0, 51.0], [18.0, 49.0],
                    ]],
                }
            }
        }
    }


def test_build_bounds_filter_wraps_antimeridian():
    # sw_lng > ne_lng means the viewport was panned across the antimeridian — a
    # GeoJSON polygon can't express that wrap, so it falls back to the full
    # longitude range for the given latitude band.
    query_filter = RoutebaseService.build_bounds_filter(BoundsBox(sw_lat=-20.0, sw_lng=170.0, ne_lat=-16.0, ne_lng=-170.0))
    coords = query_filter["location"]["$geoWithin"]["$geometry"]["coordinates"][0]
    lngs = {point[0] for point in coords}
    assert lngs == {-180.0, 180.0}


def test_build_bounds_filter_normalizes_unwrapped_leaflet_longitudes():
    # Leaflet's map.getBounds() doesn't wrap at +/-180 during continuous panning —
    # sw_lng=185/ne_lng=200 is a real (if unusual) box that's shifted a full turn past
    # the dateline, not an error. It should normalize to the same box as sw_lng=-175/
    # ne_lng=-160, not get rejected or silently misqueried.
    query_filter = RoutebaseService.build_bounds_filter(BoundsBox(sw_lat=10.0, sw_lng=185.0, ne_lat=12.0, ne_lng=200.0))
    coords = query_filter["location"]["$geoWithin"]["$geometry"]["coordinates"][0]
    lngs = [point[0] for point in coords]
    assert lngs == [-175.0, -160.0, -160.0, -175.0, -175.0]


def test_build_bounds_filter_normalizes_negative_unwrapped_longitude():
    query_filter = RoutebaseService.build_bounds_filter(BoundsBox(sw_lat=10.0, sw_lng=-370.0, ne_lat=12.0, ne_lng=-350.0))
    coords = query_filter["location"]["$geoWithin"]["$geometry"]["coordinates"][0]
    lngs = [point[0] for point in coords]
    assert lngs == [-10.0, 10.0, 10.0, -10.0, -10.0]


def test_build_bounds_filter_clamps_latitude():
    query_filter = RoutebaseService.build_bounds_filter(BoundsBox(sw_lat=-95.0, sw_lng=10.0, ne_lat=95.0, ne_lng=20.0))
    coords = query_filter["location"]["$geoWithin"]["$geometry"]["coordinates"][0]
    lats = {point[1] for point in coords}
    assert lats == {-90.0, 90.0}
