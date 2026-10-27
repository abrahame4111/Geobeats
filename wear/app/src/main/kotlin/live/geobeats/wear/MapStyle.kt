package live.geobeats.wear

import com.mapbox.bindgen.Value
import com.mapbox.geojson.Feature
import com.mapbox.geojson.FeatureCollection
import com.mapbox.geojson.Point
import com.mapbox.maps.Style
import com.mapbox.maps.extension.style.atmosphere.generated.atmosphere
import com.mapbox.maps.extension.style.expressions.generated.Expression
import com.mapbox.maps.extension.style.layers.generated.heatmapLayer
import com.mapbox.maps.extension.style.layers.properties.generated.ProjectionName
import com.mapbox.maps.extension.style.projection.generated.projection
import com.mapbox.maps.extension.style.sources.generated.GeoJsonSource
import com.mapbox.maps.extension.style.sources.generated.geoJsonSource
import com.mapbox.maps.extension.style.sources.getSourceAs
import com.mapbox.maps.extension.style.style

/**
 * Port of the phone map page (backend/server.py /api/mapbox.html): Mapbox dark-v11 globe,
 * repainted with the GeoBeats neon palette, purple atmosphere, and a listener heatmap.
 */
object MapStyle {
    const val USERS_SOURCE = "geobeats-users-src"
    const val HEAT_LAYER = "geobeats-users-heat"

    // Palette (same values as PALETTE in the phone map page)
    private const val BG = "#05010f"
    private const val LAND = "#1a0a2e"
    private const val LAND_ACCENT = "#231038"
    private const val PARK = "#0c1f12"
    private const val WATER = "#02060f"
    private const val WATER_DEEP = "#03081a"
    private const val ROAD = "#1a0e2c"
    private const val ROAD_ARTERIAL = "#321648"
    private const val ROAD_STROKE = "#7a1ec2"
    private const val HIGHWAY = "#FF00AA"
    private const val HIGHWAY_CASE = "#00E5FF"
    private const val INTERSTATE = "#FF1493"
    private const val LABEL = "#00E5FF"
    private const val LABEL_COUNTRY = "#FF66E0"
    private const val LABEL_DIM = "#B026FF"
    private const val LABEL_STROKE = "#000000"
    private const val BORDER = "#FF00AA"
    private const val BORDER_COUNTRY = "#FF1493"
    private const val BUILDING = "#180a25"

    fun content() = style(Style.DARK) {
        +projection(ProjectionName.GLOBE)
        // Phone uses a blue halo; this is the purple version for the watch's brand look.
        // Change `highColor` to "rgb(36, 92, 223)" to match the phone exactly.
        +atmosphere {
            color("rgb(120, 40, 200)")
            highColor("rgb(176, 38, 255)")
            horizonBlend(0.06)
            spaceColor("rgb(8, 4, 18)")
            starIntensity(0.85)
        }
        +geoJsonSource(USERS_SOURCE) {
            featureCollection(FeatureCollection.fromFeatures(emptyList<Feature>()))
        }
        +heatmapLayer(HEAT_LAYER, USERS_SOURCE) {
            maxZoom(13.0)
            heatmapWeight(
                Expression.interpolate(
                    Expression.linear(), Expression.get("weight"),
                    Expression.literal(0.0), Expression.literal(0.3),
                    Expression.literal(1.0), Expression.literal(1.0),
                )
            )
            heatmapIntensity(
                Expression.interpolate(
                    Expression.linear(), Expression.zoom(),
                    Expression.literal(0.0), Expression.literal(0.8),
                    Expression.literal(4.0), Expression.literal(1.4),
                    Expression.literal(9.0), Expression.literal(2.0),
                )
            )
            // cyan -> purple -> yellow -> orange -> red, as on the phone
            heatmapColor(
                Expression.interpolate(
                    Expression.linear(), Expression.heatmapDensity(),
                    Expression.literal(0.0), Expression.rgba(0.0, 0.0, 0.0, 0.0),
                    Expression.literal(0.1), Expression.rgba(0.0, 229.0, 255.0, 0.55),
                    Expression.literal(0.3), Expression.rgba(176.0, 38.0, 255.0, 0.7),
                    Expression.literal(0.5), Expression.rgba(255.0, 196.0, 0.0, 0.85),
                    Expression.literal(0.7), Expression.rgba(255.0, 100.0, 0.0, 0.92),
                    Expression.literal(1.0), Expression.rgba(255.0, 0.0, 50.0, 0.96),
                )
            )
            // Smaller radii than the phone: the watch screen is ~1.5 inches.
            heatmapRadius(
                Expression.interpolate(
                    Expression.linear(), Expression.zoom(),
                    Expression.literal(0.0), Expression.literal(12.0),
                    Expression.literal(4.0), Expression.literal(26.0),
                    Expression.literal(9.0), Expression.literal(44.0),
                    Expression.literal(13.0), Expression.literal(70.0),
                )
            )
            heatmapOpacity(
                Expression.interpolate(
                    Expression.linear(), Expression.zoom(),
                    Expression.literal(0.0), Expression.literal(0.95),
                    Expression.literal(9.0), Expression.literal(0.75),
                    Expression.literal(12.0), Expression.literal(0.25),
                    Expression.literal(13.0), Expression.literal(0.0),
                )
            )
        }
    }

    /** Pushes the online people into the heatmap source. */
    fun setUsers(style: Style, users: List<OnlineUser>) {
        val features = users.map { u ->
            Feature.fromGeometry(Point.fromLngLat(u.lng, u.lat)).also {
                it.addNumberProperty("weight", if (u.playing) 1.0 else 0.3)
            }
        }
        style.getSourceAs<GeoJsonSource>(USERS_SOURCE)?.featureCollection(FeatureCollection.fromFeatures(features))
    }

    /** Port of paintGeoBeats(): recolor the stock dark-v11 layers by id pattern + type. */
    fun paint(style: Style) {
        fun set(id: String, prop: String, value: String) {
            style.setStyleLayerProperty(id, prop, Value.valueOf(value))
        }
        fun setNum(id: String, prop: String, value: Double) {
            style.setStyleLayerProperty(id, prop, Value.valueOf(value))
        }

        set("land", "background-color", LAND)

        for (layer in style.styleLayers) {
            val id = layer.id
            val type = layer.type

            // water
            if (id.contains("water") && type == "fill") set(id, "fill-color", WATER)
            if (id.contains("waterway")) set(id, "line-color", WATER_DEEP)

            // land cover
            if (type == "fill" && (id.contains("land") || id.contains("landcover"))) {
                when {
                    id.contains("park") || id.contains("grass") || id.contains("wood") || id.contains("crop") ->
                        set(id, "fill-color", PARK)
                    id.contains("sand") || id.contains("rock") || id.contains("snow") ->
                        set(id, "fill-color", LAND_ACCENT)
                    else -> set(id, "fill-color", LAND)
                }
            }
            if (id.contains("park") && type == "fill") set(id, "fill-color", PARK)

            // roads
            if (type == "line") {
                if (id.contains("road-street") || id.contains("road-minor") || id.contains("road-path") ||
                    id.contains("road-pedestrian")
                ) {
                    set(id, "line-color", ROAD)
                }
                if (id.contains("road-secondary") || id.contains("road-tertiary") || id.contains("road-primary")) {
                    set(id, "line-color", if (id.endsWith("-case")) ROAD_STROKE else ROAD_ARTERIAL)
                }
                if (id.contains("road-trunk") || id.contains("road-motorway")) {
                    when {
                        id.endsWith("-case") -> set(id, "line-color", HIGHWAY_CASE)
                        id.contains("motorway") -> set(id, "line-color", HIGHWAY)
                        else -> set(id, "line-color", INTERSTATE)
                    }
                }
                // borders
                if (id.contains("admin-0")) set(id, "line-color", BORDER_COUNTRY)
                if (id.contains("admin-1")) set(id, "line-color", BORDER)
            }

            // buildings
            if (id == "building" && type == "fill") set(id, "fill-color", BUILDING)

            // labels
            if (type == "symbol") {
                when {
                    id.contains("country") -> {
                        set(id, "text-color", LABEL_COUNTRY)
                        set(id, "text-halo-color", LABEL_STROKE)
                        setNum(id, "text-halo-width", 2.0)
                    }
                    id.contains("settlement") || id.contains("place") || id.contains("state") ||
                        id.contains("continent") -> {
                        set(id, "text-color", LABEL)
                        set(id, "text-halo-color", LABEL_STROKE)
                        setNum(id, "text-halo-width", 2.0)
                    }
                    id.contains("road") -> {
                        set(id, "text-color", LABEL_COUNTRY)
                        set(id, "text-halo-color", LABEL_STROKE)
                    }
                    id.contains("poi") || id.contains("transit") || id.contains("airport") ->
                        set(id, "visibility", "none")
                    else -> {
                        set(id, "text-color", LABEL_DIM)
                        set(id, "text-halo-color", LABEL_STROKE)
                    }
                }
            }
            if (type == "circle" && id.contains("poi")) set(id, "visibility", "none")
        }
    }
}
