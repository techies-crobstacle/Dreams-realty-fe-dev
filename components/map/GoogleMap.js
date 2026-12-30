import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  GoogleMap as ReactGoogleMap,
  InfoWindowF as InfoWindow,
  MarkerF as Marker,
} from "@react-google-maps/api";
import { getValue } from "/utils/lodash";

const divStyle = {
  background: `white`,
  display: "flex",
  margin: 0,
};

const onLoad = (marker) => {};

function pinIcon(active) {
  return {
    path: "M 0 0 C -3 -6 -11 -13 -11 -22 A 11 11 0 0 1 11 -22 C 11 -13 3 -6 0 0 Z M 0 -26 A 4 4 0 1 0 0 -18 A 4 4 0 1 0 0 -26 Z",
    fillColor: active ? "#d92d20" : "#6290c9",
    fillOpacity: 1,
    strokeColor: "#fff",
    strokeWeight: 1.5,
    scale: active ? 1.4 : 1,
    anchor: new google.maps.Point(0, 0),
  };
}

const ZOOM = 10.5;
const FOCUS_ZOOM = 15;

function GoogleMap(props) {
  const { places = [], mapContainerStyle, isLoaded, loadError } = props;
  const [info, setInfo] = useState(null);
  const [map, setMap] = useState(null);
  // The view being applied. It is replayed if the map is hidden or resized before it settles.
  const pendingView = useRef(null);
  const groups = useMemo(() => {
    if (!props.onSelect) return places.map(place => [place]);
    const byPosition = new Map();
    for (const place of places) {
      const key = `${place.lat},${place.lng}`;
      if (!byPosition.has(key)) byPosition.set(key, []);
      byPosition.get(key).push(place);
    }
    return [...byPosition.values()];
  }, [places, !!props.onSelect]);

  const focusedPlace = places.find(place => place.id === props.focusRequest?.id);
  const focusLat = focusedPlace?.lat;
  const focusLng = focusedPlace?.lng;

  function showView(view) {
    pendingView.current = view;
    view();
  }

  function fitPlaces() {
    if (groups.length === 1) {
      map.setCenter(places[0]);
      map.setZoom(ZOOM);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    places.forEach(place => bounds.extend(place));
    // A distant coordinate should not make the local property map open at continent scale.
    const span = bounds.toSpan();
    if (span.lat() > 2 || span.lng() > 2) {
      map.setCenter(props.initialCenter || places[0]);
      map.setZoom(ZOOM);
    } else {
      map.fitBounds(bounds, 54);
    }
  }

  useEffect(() => {
    if (!map || !props.fitResults || !places.length || focusedPlace) return;
    showView(fitPlaces);
  }, [map, props.fitResults, places, groups]);
  const selected = props.onSelect && places.find(place => place.id === props.selectedId);
  const firstPlace = places[0];
  const center = useMemo(() => firstPlace && ({ lat: firstPlace.lat, lng: firstPlace.lng }), [firstPlace?.lat, firstPlace?.lng]);
  useEffect(() => {
    if (!map || !props.onSelect || !window.ResizeObserver) return;
    const observer = new ResizeObserver(() => {
      const node = map.getDiv();
      if (!node.clientWidth || !node.clientHeight) return;
      const currentCenter = map.getCenter();
      google.maps.event.trigger(map, "resize");
      if (pendingView.current) pendingView.current();
      else if (currentCenter) map.setCenter(currentCenter);
    });
    observer.observe(map.getDiv());
    const settled = map.addListener("idle", () => {
      if (map.getDiv().clientWidth) pendingView.current = null;
    });
    return () => {
      observer.disconnect();
      settled.remove();
    };
  }, [map, !!props.onSelect]);
  useEffect(() => {
    if (!map || !props.focusRequest) return;
    setInfo(null);
    if (focusLat === undefined || focusLng === undefined) {
      // Without a location, show all results instead of staying on the previous selection.
      if (places.length) showView(fitPlaces);
      return;
    }
    showView(() => {
      map.setZoom(Math.max(map.getZoom() || 0, FOCUS_ZOOM));
      map.panTo({ lat: focusLat, lng: focusLng });
    });
  }, [map, props.focusRequest, props.fitResults, focusLat, focusLng]);

  useEffect(() => {
    setInfo(null);
  }, [places]);

  useEffect(() => {
    if (props.onSelect && info?.group.length === 1 && info.id !== props.selectedId) setInfo(null);
  }, [props.selectedId, info, props.onSelect]);

  const onMarkerClick = (e, place, group) => {
    if (e.latLng) {
      if (group.length === 1 && props.onSelect) {
        props.onSelect(place.id);
        setInfo(null);
        return;
      }
      setInfo({
        ...place,
        group,
        lat: e.latLng.lat(),
        lng: e.latLng.lng(),
      });
    }
  };

  // Keep the controls clear of the floating WhatsApp button on small screens.
  const options = useMemo(() => {
    if (!isLoaded || !props.compact) return undefined;
    const position = google.maps.ControlPosition.RIGHT_CENTER;
    return {
      cameraControlOptions: { position },
      zoomControlOptions: { position },
      streetViewControlOptions: { position },
    };
  }, [isLoaded, props.compact]);

  const renderMap = () => {
    if (!center) {
      return <h1>No places available</h1>;
    }

    return (
      <ReactGoogleMap
        mapContainerStyle={mapContainerStyle}
        onLoad={setMap}
        onUnmount={() => setMap(null)}
        center={center}
        zoom={ZOOM}
        options={options}
      >
        {info && (
          <InfoWindow
            onLoad={onLoad}
            position={info}
            onCloseClick={() => setInfo(null)}
            options={{ pixelOffset: new google.maps.Size(0, -30) }}
          >
            {info.group.length > 1 ? (
              <ul style={{ paddingLeft: 20 }}>
                {info.group.map(place => (
                  <li key={place.id}>
                    <button type="button" onClick={() => { props.onSelect(place.id); setInfo(null); }}
                      style={props.compact ? { minHeight: 44, textAlign: "left" } : undefined}
                      aria-pressed={place.id === props.selectedId}>
                      {place.name} {place.price && `· ${place.price}`}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <div style={divStyle}>
              <img
                src={
                  getValue(info, "image", "")
                    ? process.env.NEXT_PUBLIC_API_URL +
                      getValue(info, "image", "")
                    : "https://via.placeholder.com/150"
                }
                alt={info.name}
                height={80}
                width={80}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  textAlign: "left",
                  padding: 5,
                }}
              >
                <h3 style={{ margin: 0 }}>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href={
                      info.type !== "rent"
                        ? `/property-for-sale/${info.slug}`
                        : `/property-for-rent/${info.slug}`
                    }
                  >
                    {info.name}
                  </a>
                </h3>
                <p>{info.address}</p>
                {info.price && <p>{info.price}</p>}
              </div>
            </div>}
          </InfoWindow>
        )}
        {groups.map(group => {
          const place = group.includes(selected) ? selected : group[0];
          const label = group.length > 1 ? `${group.length} properties` : place.price || "";
          return (
            <Marker
              key={group[0].id ?? place.lng}
              title={group.length > 1 ? label : [place.name, label].filter(Boolean).join(" · ")}
              zIndex={props.onSelect ? (place === selected ? 1000 : 1) : undefined}
              icon={props.onSelect ? pinIcon(place === selected) : undefined}
              onLoad={onLoad}
              position={place}
              onClick={(e) => onMarkerClick(e, place, group)}
            />
          );
        })}
      </ReactGoogleMap>
    );
  };

  if (loadError) return <h1>The map could not be loaded at this time.</h1>;

  if (!isLoaded) return <p>Loading map…</p>;
  return renderMap();
}

export default React.memo(GoogleMap);
