import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { RADIO_COLORS, RADIO_GENRES, radio } from "../api";
import { BG, BORDER, CARD, PURPLE, ScreenHeader, StationArt, useAuth } from "../components/radioUi";

export default function CreateStationScreen() {
  const navigation = useNavigation<any>();
  const auth = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("Pop");
  const [color, setColor] = useState(RADIO_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim().length >= 2;

  const submit = async () => {
    if (!auth || !valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const station = await radio.create(auth, { name: name.trim(), description: description.trim(), genre, color });
      // Replace this screen with the studio so Back returns to the station list.
      navigation.replace("Studio", { stationId: station.station_id });
    } catch (e: any) {
      const msg = String(e?.message || e);
      setError(msg.includes("up to 5") ? "You can have up to 5 stations." : `Couldn't create the station: ${msg.slice(0, 120)}`);
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title="New station" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          <StationArt station={{ color, name, now_playing: null }} size={84} />
          <View style={{ flex: 1 }}>
            <Text style={styles.previewName} numberOfLines={1}>
              {name.trim() || "Your station"}
            </Text>
            <Text style={styles.previewSub}>
              {genre} · by {auth?.display_name || "you"}
            </Text>
          </View>
        </View>

        <Text style={styles.label}>STATION NAME</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Midnight Drive FM"
          placeholderTextColor="rgba(255,255,255,0.3)"
          maxLength={40}
          style={styles.input}
          testID="station-name"
        />

        <Text style={styles.label}>DESCRIPTION</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="What will listeners hear?"
          placeholderTextColor="rgba(255,255,255,0.3)"
          maxLength={240}
          multiline
          style={[styles.input, { height: 90, textAlignVertical: "top" }]}
          testID="station-description"
        />
        <Text style={styles.counter}>{description.length}/240</Text>

        <Text style={styles.label}>GENRE</Text>
        <View style={styles.chips}>
          {RADIO_GENRES.map((g) => (
            <TouchableOpacity key={g} onPress={() => setGenre(g)} style={[styles.chip, genre === g && { backgroundColor: color, borderColor: color }]} activeOpacity={0.8}>
              <Text style={[styles.chipText, genre === g && { color: "#fff" }]}>{g}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>COLOR</Text>
        <View style={styles.chips}>
          {RADIO_COLORS.map((c) => (
            <TouchableOpacity key={c} onPress={() => setColor(c)} style={[styles.swatch, { backgroundColor: c }, color === c && styles.swatchOn]} activeOpacity={0.8}>
              {color === c ? <Ionicons name="checkmark" size={18} color="#fff" /> : null}
            </TouchableOpacity>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity onPress={submit} disabled={!valid || saving} style={[styles.cta, (!valid || saving) && { opacity: 0.4 }]} activeOpacity={0.85} testID="create-station-submit">
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>Create station &amp; open studio</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  preview: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 18, padding: 14 },
  previewName: { color: "#fff", fontSize: 18, fontWeight: "900" },
  previewSub: { color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 3 },
  label: { color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: 22, marginBottom: 8 },
  input: { backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 12, color: "#fff", paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  counter: { color: "rgba(255,255,255,0.35)", fontSize: 11, textAlign: "right", marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: BORDER, backgroundColor: CARD },
  chipText: { color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: "700" },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: "#fff" },
  error: { color: "#FF8A00", marginTop: 16, fontSize: 13 },
  cta: { marginTop: 28, backgroundColor: PURPLE, borderRadius: 14, paddingVertical: 15, alignItems: "center" },
  ctaText: { color: "#fff", fontSize: 16, fontWeight: "900" },
});
