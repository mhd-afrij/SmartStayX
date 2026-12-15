import React, { useEffect, useMemo, useRef, useState } from "react";
import { Viewer, Entity, PointGraphics, LabelGraphics, PolylineGraphics } from "resium";
import * as Cesium from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

if (typeof window !== "undefined" && !window.CESIUM_BASE_URL) {
  window.CESIUM_BASE_URL = import.meta.env.DEV
    ? "/node_modules/cesium/Build/Cesium/"
    : "/cesium/";
}

const DEFAULT_CAMERA = {
  longitude: 60.0,
  latitude: 20.0,
  height: 12000000,
};

class GlobeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Failed to render 3D Earth." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#101827] p-6 text-center text-[#F8FAFC]">
          <p className="text-base font-semibold text-[#42D9F5]">3D Globe Unavailable</p>
          <p className="mt-2 max-w-md text-sm text-[#94A3B8]">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const EarthGlobeInner = ({
  locations = [],
  selectedHotelId = null,
  onSelectHotel,
  flyToTarget = null,
  userLocation = null,
}) => {
  const viewerRef = useRef(null);
  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const flyToCoordinates = (longitude, latitude, height = 350000) => {
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer || !Number.isFinite(longitude) || !Number.isFinite(latitude)) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
      duration: 1.4,
    });
  };

  const baseLayer = useMemo(() => {
    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN;
    if (ionToken) {
      return undefined; // Ion token set at module load below
    }
    const provider = new Cesium.UrlTemplateImageryProvider({
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      credit: "Esri, Maxar, Earthstar Geographics",
    });
    return new Cesium.ImageryLayer(provider);
  }, []);

  useEffect(() => {
    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN;
    if (ionToken) Cesium.Ion.defaultAccessToken = ionToken;
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer) return;

    viewer.scene.globe.enableLighting = true;
    viewer.scene.globe.showGroundAtmosphere = true;
    if (viewer.scene.skyAtmosphere) {
      viewer.scene.skyAtmosphere.show = true;
    }

    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        DEFAULT_CAMERA.longitude,
        DEFAULT_CAMERA.latitude,
        DEFAULT_CAMERA.height
      ),
    });
  }, []);

  useEffect(() => {
    if (flyToTarget && Number.isFinite(flyToTarget.longitude) && Number.isFinite(flyToTarget.latitude)) {
      flyToCoordinates(flyToTarget.longitude, flyToTarget.latitude, flyToTarget.height || 350000);
    }
  }, [flyToTarget]);

  const handleZoom = (factor) => {
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer) return;
    const cameraHeight = viewer.camera.positionCartographic.height;
    const step = Math.max(cameraHeight * 0.35, 5000);
    if (factor > 0) {
      viewer.camera.zoomIn(step);
    } else {
      viewer.camera.zoomOut(step);
    }
  };

  const handleReset = () => {
    flyToCoordinates(DEFAULT_CAMERA.longitude, DEFAULT_CAMERA.latitude, DEFAULT_CAMERA.height);
  };

  const handleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative h-[460px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#070B14] shadow-2xl sm:h-[540px] lg:h-[600px]"
    >
      <Viewer
        ref={viewerRef}
        full
        baseLayer={baseLayer}
        animation={false}
        timeline={false}
        baseLayerPicker={false}
        geocoder={false}
        homeButton={false}
        sceneModePicker={false}
        navigationHelpButton={false}
        fullscreenButton={false}
        infoBox={false}
        selectionIndicator={false}
      >
        {locations.map((loc) => {
          const isSelected = loc.hotelId === selectedHotelId;
          const distanceLabel =
            Number.isFinite(loc.distanceKm) ? ` • ${loc.distanceKm} km` : "";
          return (
            <Entity
              key={loc.hotelId}
              name={loc.name}
              position={Cesium.Cartesian3.fromDegrees(loc.longitude, loc.latitude, 0)}
              onClick={() => onSelectHotel?.(loc)}
            >
              <PointGraphics
                pixelSize={isSelected ? 15 : 10}
                color={Cesium.Color.fromCssColorString(isSelected ? "#8B7CFF" : "#42D9F5")}
                outlineColor={Cesium.Color.fromCssColorString("#070B14")}
                outlineWidth={2}
              />
              {isSelected && (
                <LabelGraphics
                  text={`${loc.name}${distanceLabel}`}
                  font="13px sans-serif"
                  fillColor={Cesium.Color.fromCssColorString("#F8FAFC")}
                  outlineColor={Cesium.Color.fromCssColorString("#070B14")}
                  outlineWidth={3}
                  style={Cesium.LabelStyle.FILL_AND_OUTLINE}
                  verticalOrigin={Cesium.VerticalOrigin.BOTTOM}
                  pixelOffset={new Cesium.Cartesian2(0, -16)}
                />
              )}
            </Entity>
          );
        })}

        {userLocation &&
          Number.isFinite(userLocation.longitude) &&
          Number.isFinite(userLocation.latitude) &&
          locations
            .filter((loc) => loc.hotelId === selectedHotelId && Number.isFinite(loc.distanceKm))
            .map((loc) => (
              <Entity key={`line-${loc.hotelId}`}>
                <PolylineGraphics
                  positions={Cesium.Cartesian3.fromDegreesArray([
                    userLocation.longitude,
                    userLocation.latitude,
                    loc.longitude,
                    loc.latitude,
                  ])}
                  width={2}
                  material={Cesium.Color.fromCssColorString("#10B981").withAlpha(0.7)}
                  clampToGround={false}
                />
              </Entity>
            ))}

        {userLocation &&
          Number.isFinite(userLocation.longitude) &&
          Number.isFinite(userLocation.latitude) && (
            <Entity
              name="Your Location"
              position={Cesium.Cartesian3.fromDegrees(
                userLocation.longitude,
                userLocation.latitude,
                150
              )}
            >
              <PointGraphics
                pixelSize={15}
                color={Cesium.Color.fromCssColorString("#10B981")}
                outlineColor={Cesium.Color.WHITE}
                outlineWidth={3}
                disableDepthTestDistance={Number.POSITIVE_INFINITY}
              />
              <LabelGraphics
                text="Your Location"
                font="600 12px Inter, sans-serif"
                fillColor={Cesium.Color.fromCssColorString("#A7F3D0")}
                outlineColor={Cesium.Color.fromCssColorString("#070B14")}
                outlineWidth={3}
                style={Cesium.LabelStyle.FILL_AND_OUTLINE}
                pixelOffset={new Cesium.Cartesian2(0, -22)}
                disableDepthTestDistance={Number.POSITIVE_INFINITY}
              />
            </Entity>
          )}
      </Viewer>

      {/* Camera & Fullscreen Controls */}
      <div className="absolute right-4 top-4 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => handleZoom(1)}
          aria-label="Zoom in"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#42D9F5]/60 hover:text-[#42D9F5]"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-1)}
          aria-label="Zoom out"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#42D9F5]/60 hover:text-[#42D9F5]"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset camera"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#42D9F5]/60 hover:text-[#42D9F5]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#42D9F5]/60 hover:text-[#42D9F5]"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};

const EarthGlobe = (props) => (
  <GlobeErrorBoundary>
    <EarthGlobeInner {...props} />
  </GlobeErrorBoundary>
);

export default EarthGlobe;
