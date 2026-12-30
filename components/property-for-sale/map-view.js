import GoogleMap from "@components/map/GoogleMap";
import { useJsApiLoader } from "@react-google-maps/api";
import { getValue } from "@utils/lodash";

export default function MapView(props) {
  const { isLoaded, loadError } = useJsApiLoader({
    // googleMapsApiKey: "AIzaSyBWyyK5gkujBpxYNim55MUoSfo6cDWJM6w",
    // googleMapsApiKey: "AIzaSyB_LZsNx4Hw-XJGOO78C_cWhci9M3vDrv4",
    googleMapsApiKey: "AIzaSyCvzAcBeETi8eSSUzUuK6HjziyWAAE3-Mo",
  });
  const containerStyle = {
    width: "100%",
    height: props.onSelect ? "100%" : "475px",
  };

  return (
    <section className={props.onSelect ? "property-map" : "map-view-wrapper position-relative mb-5 mb-sm-0"}>
      <GoogleMap
        selectedId={props.selectedId}
        fitResults={props.fitResults}
        initialCenter={props.initialCenter}
        focusRequest={props.focusRequest}
        compact={props.compact}
        onSelect={props.onSelect}
        isLoaded={isLoaded}
        loadError={loadError}
        places={getValue(props, "mapData", [])}
        mapContainerStyle={containerStyle}
      />
    </section>
  );
}
