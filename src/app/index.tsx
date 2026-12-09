import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../../lib/supabase";

type RiwayatTawar = {
  penawar: string;
  nominal: number;
  waktu: string;
};

type BarangLelang = {
  id: string;
  judul: string;
  deskripsi: string;
  kategori: string;
  penjual: string;
  foto_url: string;
  harga_awal: number;
  harga_tertinggi: number;
  penawar_tertinggi: string | null;
  kelipatan_min: number;
  berakhir_pada: string;
  riwayat: RiwayatTawar[];
};

const KATEGORI = ["Semua", "Elektronik", "Olahraga", "Hobi & Musik", "Otomotif", "Lainnya"];
const KATEGORI_FORM = ["Elektronik", "Olahraga", "Hobi & Musik", "Otomotif", "Lainnya"];

const FOTO_DEFAULT: Record<string, string> = {
  Elektronik: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600",
  Olahraga: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600",
  "Hobi & Musik": "https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=600",
  Otomotif: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=600",
  Lainnya: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600",
};

function formatRupiah(angka: number) {
  return "Rp " + Number(angka || 0).toLocaleString("id-ID");
}

function formatSisaWaktu(berakhirPada: string, sekarang: number) {
  const selisih = new Date(berakhirPada).getTime() - sekarang;
  if (Number.isNaN(selisih) || selisih <= 0) return "Berakhir";
  const totalDetik = Math.floor(selisih / 1000);
  const jam = Math.floor(totalDetik / 3600);
  const menit = Math.floor((totalDetik % 3600) / 60);
  const detik = totalDetik % 60;
  return `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}:${String(detik).padStart(2, "0")}`;
}

function normalisasiBarang(row: Record<string, unknown>): BarangLelang {
  const riwayatMentah = Array.isArray(row.riwayat)
    ? row.riwayat
    : Array.isArray(row.history)
    ? row.history
    : [];

  const riwayat: RiwayatTawar[] = riwayatMentah
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      return {
        penawar: String(obj.penawar ?? obj.bidder ?? "Penawar"),
        nominal: Number(obj.nominal ?? obj.amount ?? obj.price ?? 0),
        waktu: String(obj.waktu ?? obj.time ?? ""),
      };
    })
    .filter((x): x is RiwayatTawar => x !== null);

  const kategori = String(row.kategori ?? row.category ?? "Lainnya");
  const hargaAwal = Number(row.harga_awal ?? row.start_price ?? row.price ?? 0);
  const hargaTertinggi = Number(row.harga_tertinggi ?? row.price ?? hargaAwal);
  const fotoMentah = String(row.foto_url ?? row.image_url ?? row.foto ?? "").trim();
  const expirationMentah = String(
    row.berakhir_pada ?? row.expiration ?? row.expires_at ?? ""
  ).trim();

  return {
    id: String(row.id ?? ""),
    judul: String(row.judul ?? row.title ?? "Barang Lelang"),
    deskripsi: String(row.deskripsi ?? row.description ?? ""),
    kategori,
    penjual: String(row.penjual ?? row.seller ?? "Penjual"),
    foto_url: fotoMentah || FOTO_DEFAULT[kategori] || FOTO_DEFAULT.Lainnya,
    harga_awal: hargaAwal,
    harga_tertinggi: hargaTertinggi,
    penawar_tertinggi: row.penawar_tertinggi
      ? String(row.penawar_tertinggi)
      : row.highest_bidder
      ? String(row.highest_bidder)
      : null,
    kelipatan_min: Number(row.kelipatan_min ?? row.min_increment ?? 25000),
    berakhir_pada: expirationMentah || new Date(Date.now() + 86400000).toISOString(),
    riwayat,
  };
}

export default function HalamanUtama() {
  const [daftarBarang, setDaftarBarang] = useState<BarangLelang[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [sekarang, setSekarang] = useState(Date.now());

  const [akunAktif, setAkunAktif] = useState("Aljir Riski");
  const [cari, setCari] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");

  const [tampilForm, setTampilForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [kategoriForm, setKategoriForm] = useState("Elektronik");
  const [fotoUrl, setFotoUrl] = useState("");
  const [hargaAwal, setHargaAwal] = useState("100000");
  const [kelipatanMin, setKelipatanMin] = useState("25000");
  const [durasiJam, setDurasiJam] = useState("24");
  const [menyimpan, setMenyimpan] = useState(false);
  const [mengunggahFoto, setMengunggahFoto] = useState(false);

  const [barangDetail, setBarangDetail] = useState<BarangLelang | null>(null);
  const [nominalCustom, setNominalCustom] = useState("");
  const [konfirmasiHapusId, setKonfirmasiHapusId] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);

  const muatData = async () => {
    try {
      setMemuat(true);
      const { data, error } = await supabase.from("nawarin").select("*");

      if (error) {
        setPesan("Gagal memuat data lelang: " + error.message);
        return;
      }

      const terformat = (data ?? []).map((item) =>
        normalisasiBarang(item as Record<string, unknown>)
      );
      setDaftarBarang(terformat);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Kesalahan koneksi: " + msg);
    } finally {
      setMemuat(false);
    }
  };

  useEffect(() => {
    muatData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSekarang(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const kosongkanForm = () => {
    setEditId(null);
    setJudul("");
    setDeskripsi("");
    setKategoriForm("Elektronik");
    setFotoUrl("");
    setHargaAwal("100000");
    setKelipatanMin("25000");
    setDurasiJam("24");
  };

  const pilihDanUploadFoto = async () => {
    try {
      setPesan("");
      const izin = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!izin.granted) {
        setPesan("Izin akses galeri/file diperlukan untuk memilih foto.");
        return;
      }

      const hasil = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.7,
      });

      if (hasil.canceled || !hasil.assets || hasil.assets.length === 0) return;

      const aset = hasil.assets[0];
      const ekstensi = (aset.fileName?.split(".").pop() || aset.uri.split(".").pop() || "jpg")
        .split("?")[0]
        .toLowerCase();
      const mimeType = aset.mimeType || (ekstensi === "png" ? "image/png" : "image/jpeg");
      const pathSimpan = `barang-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ekstensi}`;

      setMengunggahFoto(true);

      let bodyUpload: Blob | FormData;
      if (Platform.OS === "web") {
        const respon = await fetch(aset.uri);
        bodyUpload = await respon.blob();
      } else {
        const formData = new FormData();
        formData.append("file", {
          uri: aset.uri,
          name: pathSimpan,
          type: mimeType,
        } as unknown as Blob);
        bodyUpload = formData;
      }

      const { error: uploadError } = await supabase.storage
        .from("foto-nawarin")
        .upload(pathSimpan, bodyUpload, {
          contentType: mimeType,
          upsert: false,
        });

      if (uploadError) {
        setPesan("Gagal upload foto: " + uploadError.message);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("foto-nawarin")
        .getPublicUrl(pathSimpan);

      setFotoUrl(urlData.publicUrl);
      setPesan("Foto berhasil diupload ke penyimpanan!");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Terjadi kesalahan saat upload foto: " + msg);
    } finally {
      setMengunggahFoto(false);
    }
  };

  const bukaFormBaru = () => {
    kosongkanForm();
    setTampilForm(true);
    setPesan("");
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const bukaFormEdit = (item: BarangLelang) => {
    setEditId(item.id);
    setJudul(item.judul);
    setDeskripsi(item.deskripsi);
    setKategoriForm(KATEGORI_FORM.includes(item.kategori) ? item.kategori : "Lainnya");
    setFotoUrl(item.foto_url);
    setHargaAwal(String(item.harga_awal));
    setKelipatanMin(String(item.kelipatan_min));
    const sisaJam = Math.max(
      1,
      Math.round((new Date(item.berakhir_pada).getTime() - Date.now()) / 3600000)
    );
    setDurasiJam(String(sisaJam));
    setTampilForm(true);
    setPesan("");
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const simpanBarang = async () => {
    if (!judul.trim()) {
      setPesan("Nama barang wajib diisi.");
      return;
    }

    const awalAngka = Math.max(0, Number(hargaAwal.replace(/\D/g, "")) || 0);
    const kelipatanAngka = Math.max(1000, Number(kelipatanMin.replace(/\D/g, "")) || 25000);
    const jamAngka = Math.max(1, Number(durasiJam.replace(/\D/g, "")) || 24);
    const fotoFinal =
      fotoUrl.trim() || FOTO_DEFAULT[kategoriForm] || FOTO_DEFAULT.Lainnya;

    try {
      setMenyimpan(true);
      setPesan("");

      const berakhirBaru = new Date(Date.now() + jamAngka * 3600000).toISOString();

      if (editId) {
        const lama = daftarBarang.find((b) => b.id === editId);
        const hargaTertinggiBaru = lama
          ? Math.max(awalAngka, lama.harga_tertinggi)
          : awalAngka;

        const payloadUpdate: Record<string, unknown> = {
          title: judul.trim(),
          price: hargaTertinggiBaru,
          expiration: berakhirBaru,
        };

        const { error } = await supabase
          .from("nawarin")
          .update(payloadUpdate)
          .eq("id", editId);

        if (error) {
          setPesan("Gagal mengubah barang: " + error.message);
          return;
        }

        setDaftarBarang((prev) =>
          prev.map((b) =>
            b.id === editId
              ? {
                  ...b,
                  judul: judul.trim(),
                  deskripsi: deskripsi.trim() || b.deskripsi,
                  kategori: kategoriForm,
                  foto_url: fotoFinal,
                  harga_awal: awalAngka,
                  harga_tertinggi: hargaTertinggiBaru,
                  kelipatan_min: kelipatanAngka,
                  berakhir_pada: berakhirBaru,
                }
              : b
          )
        );
        setPesan("Perubahan barang berhasil disimpan!");
      } else {
        const payloadInsert: Record<string, unknown> = {
          title: judul.trim(),
          price: awalAngka,
          expiration: berakhirBaru,
          history: [],
        };

        const { data: inserted, error } = await supabase
          .from("nawarin")
          .insert(payloadInsert)
          .select("*")
          .single();

        if (error) {
          setPesan("Gagal memasang barang: " + error.message);
          return;
        }

        const itemBaru = normalisasiBarang({
          ...(inserted as Record<string, unknown>),
          judul: judul.trim(),
          deskripsi: deskripsi.trim() || "Barang lelang siap ditawar.",
          kategori: kategoriForm,
          penjual: akunAktif.trim() || "Aljir Riski",
          foto_url: fotoFinal,
          harga_awal: awalAngka,
          harga_tertinggi: awalAngka,
          kelipatan_min: kelipatanAngka,
          berakhir_pada: berakhirBaru,
        });

        setDaftarBarang((prev) => [itemBaru, ...prev]);
        setPesan("Barang berhasil dipasang di Nawarin.com!");
      }

      kosongkanForm();
      setTampilForm(false);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Kesalahan saat menyimpan: " + msg);
    } finally {
      setMenyimpan(false);
    }
  };

  const ajukanTawaran = async (item: BarangLelang, nominalBaru: number) => {
    const namaPenawar = akunAktif.trim() || "Aljir Riski";
    const batasMinimal =
      item.penawar_tertinggi === null
        ? item.harga_awal
        : item.harga_tertinggi + item.kelipatan_min;

    if (nominalBaru < batasMinimal) {
      setPesan(`Tawaran minimal untuk "${item.judul}" adalah ${formatRupiah(batasMinimal)}.`);
      return;
    }

    const entriBaru: RiwayatTawar = {
      penawar: namaPenawar,
      nominal: nominalBaru,
      waktu: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };

    const riwayatTerbaru = [entriBaru, ...item.riwayat];

    try {
      setPesan("");
      const { error } = await supabase
        .from("nawarin")
        .update({
          price: nominalBaru,
          history: riwayatTerbaru,
        })
        .eq("id", item.id);

      if (error) {
        setPesan("Gagal mengirim tawaran: " + error.message);
        return;
      }

      const diperbarui: BarangLelang = {
        ...item,
        harga_tertinggi: nominalBaru,
        penawar_tertinggi: namaPenawar,
        riwayat: riwayatTerbaru,
      };

      setDaftarBarang((prev) => prev.map((b) => (b.id === item.id ? diperbarui : b)));
      if (barangDetail?.id === item.id) {
        setBarangDetail(diperbarui);
      }
      setNominalCustom("");
      setPesan(`Tawaran ${formatRupiah(nominalBaru)} untuk "${item.judul}" tercatat!`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Kesalahan saat menawar: " + msg);
    }
  };

  const hapusBarang = async (id: string) => {
    try {
      setPesan("");
      const { error } = await supabase.from("nawarin").delete().eq("id", id);
      if (error) {
        setPesan("Gagal menghapus barang: " + error.message);
        return;
      }

      setKonfirmasiHapusId(null);
      if (barangDetail?.id === id) setBarangDetail(null);
      setDaftarBarang((prev) => prev.filter((b) => b.id !== id));
      setPesan("Barang lelang telah dihapus.");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Kesalahan saat menghapus: " + msg);
    }
  };

  const mintaHapus = (item: BarangLelang) => {
    if (Platform.OS === "web") {
      setKonfirmasiHapusId(item.id);
      return;
    }
    Alert.alert("Hapus Barang", `Hapus "${item.judul}" dari daftar lelang?`, [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: () => hapusBarang(item.id) },
    ]);
  };

  const barangTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftarBarang.filter((b) => {
      const cocokKategori = kategoriAktif === "Semua" || b.kategori === kategoriAktif;
      const cocokCari =
        !q ||
        b.judul.toLowerCase().includes(q) ||
        b.penjual.toLowerCase().includes(q) ||
        b.deskripsi.toLowerCase().includes(q);
      return cocokKategori && cocokCari;
    });
  }, [daftarBarang, cari, kategoriAktif]);

  return (
    <SafeAreaView style={s.aman}>
      <ScrollView
        ref={scrollRef}
        style={s.wadah}
        contentContainerStyle={s.kontenScroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.header}>
          <View style={s.headerKiri}>
            <Text style={s.brand}>Nawarin.com</Text>
            <Text style={s.tagline}>Tawar Barang Apa Pun Secara Transparan</Text>
          </View>
          <Pressable style={s.tombolPasang} onPress={bukaFormBaru}>
            <Text style={s.teksTombol}>+ Pasang Barang</Text>
          </Pressable>
        </View>

        <View style={s.kartuKontrol}>
          <Text style={s.labelKecil}>Akun Aktif (Penjual / Penawar):</Text>
          <TextInput
            style={s.input}
            value={akunAktif}
            onChangeText={setAkunAktif}
            placeholder="Nama akun aktif"
          />
        </View>

        {pesan ? (
          <View style={s.kotakPesan}>
            <Text style={s.teksPesan}>{pesan}</Text>
          </View>
        ) : null}

        {tampilForm ? (
          <View style={s.kartuForm}>
            <Text style={s.judulForm}>
              {editId ? "Ubah Data Barang Lelang" : "Pasang Barang Lelang Baru"}
            </Text>

            <TextInput
              style={s.input}
              placeholder="Nama Barang (contoh: Laptop Asus Vivobook)"
              value={judul}
              onChangeText={setJudul}
            />
            <TextInput
              style={s.input}
              placeholder="Deskripsi singkat & kondisi barang"
              value={deskripsi}
              onChangeText={setDeskripsi}
            />

            <Text style={s.labelKecil}>Kategori:</Text>
            <View style={s.barisChip}>
              {KATEGORI_FORM.map((kat) => {
                const aktif = kategoriForm === kat;
                return (
                  <Pressable
                    key={kat}
                    style={[s.chip, aktif && s.chipAktif]}
                    onPress={() => setKategoriForm(kat)}
                  >
                    <Text style={[s.teksChip, aktif && s.teksChipAktif]}>{kat}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ height: 10 }} />

            <View style={s.baris}>
              <TextInput
                style={[s.input, { flex: 1, marginBottom: 0 }]}
                placeholder="URL Foto atau upload dari perangkat"
                value={fotoUrl}
                onChangeText={setFotoUrl}
              />
              <Pressable
                style={[s.tombolUpload, mengunggahFoto && { opacity: 0.65 }]}
                onPress={pilihDanUploadFoto}
                disabled={mengunggahFoto}
              >
                <Text style={s.teksTombol}>
                  {mengunggahFoto ? "Mengupload..." : "Pilih Foto"}
                </Text>
              </Pressable>
            </View>

            <View style={{ height: 10 }} />

            <View style={s.baris}>
              <View style={{ flex: 1 }}>
                <Text style={s.labelKecil}>Harga Awal (Rp)</Text>
                <TextInput
                  style={[s.input, { marginBottom: 0 }]}
                  keyboardType="numeric"
                  value={hargaAwal}
                  onChangeText={setHargaAwal}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.labelKecil}>Kelipatan Min (Rp)</Text>
                <TextInput
                  style={[s.input, { marginBottom: 0 }]}
                  keyboardType="numeric"
                  value={kelipatanMin}
                  onChangeText={setKelipatanMin}
                />
              </View>
              <View style={{ width: 82 }}>
                <Text style={s.labelKecil}>Durasi (Jam)</Text>
                <TextInput
                  style={[s.input, { marginBottom: 0 }]}
                  keyboardType="numeric"
                  value={durasiJam}
                  onChangeText={setDurasiJam}
                />
              </View>
            </View>

            <View style={{ height: 12 }} />

            <View style={s.baris}>
              <Pressable
                style={[s.tombolUtama, menyimpan && { opacity: 0.65 }]}
                onPress={simpanBarang}
                disabled={menyimpan}
              >
                <Text style={s.teksTombol}>
                  {menyimpan ? "Menyimpan..." : editId ? "Simpan Perubahan" : "Terbitkan"}
                </Text>
              </Pressable>
              <Pressable
                style={[s.tombolUtama, s.tombolAbu]}
                onPress={() => {
                  kosongkanForm();
                  setTampilForm(false);
                }}
              >
                <Text style={s.teksTombol}>Batal</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <TextInput
          style={s.input}
          placeholder="Cari nama barang atau penjual..."
          value={cari}
          onChangeText={setCari}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.barisChip}
          style={{ marginBottom: 14 }}
        >
          {KATEGORI.map((kat) => {
            const aktif = kategoriAktif === kat;
            return (
              <Pressable
                key={kat}
                style={[s.chip, aktif && s.chipAktif]}
                onPress={() => setKategoriAktif(kat)}
              >
                <Text style={[s.teksChip, aktif && s.teksChipAktif]}>{kat}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {memuat ? (
          <Text style={s.infoTeks}>Memuat daftar barang lelang...</Text>
        ) : barangTersaring.length === 0 ? (
          <Text style={s.infoTeks}>Tidak ada barang lelang yang cocok.</Text>
        ) : (
          barangTersaring.map((item) => {
            const nominalCepat =
              item.penawar_tertinggi === null
                ? item.harga_awal
                : item.harga_tertinggi + item.kelipatan_min;
            const sisa = formatSisaWaktu(item.berakhir_pada, sekarang);
            const berakhir = sisa === "Berakhir";

            return (
              <View key={item.id} style={s.kartuBarang}>
                <Image
                  source={{ uri: item.foto_url }}
                  style={s.gambarBarang}
                  resizeMode="cover"
                />

                <View style={s.isiKartu}>
                  <View style={s.barisMeta}>
                    <View style={s.lencanaKategori}>
                      <Text style={s.teksKategori}>{item.kategori}</Text>
                    </View>
                    <Text style={[s.sisaWaktu, berakhir && s.waktuHabis]}>
                      Sisa: {sisa}
                    </Text>
                  </View>

                  <Text style={s.judulBarang}>{item.judul}</Text>
                  <Text style={s.penjualBarang}>Penjual: {item.penjual}</Text>
                  <Text style={s.deskripsiBarang}>{item.deskripsi}</Text>

                  <View style={s.kotakHarga}>
                    <Text style={s.labelHarga}>Tawaran Tertinggi Saat Ini</Text>
                    <Text style={s.nilaiHarga}>{formatRupiah(item.harga_tertinggi)}</Text>
                    <Text style={s.subHarga}>
                      {item.penawar_tertinggi
                        ? `Oleh: ${item.penawar_tertinggi}`
                        : `Harga awal: ${formatRupiah(item.harga_awal)} (belum ada penawar)`}
                    </Text>
                  </View>

                  <View style={s.barisAksi}>
                    <Pressable
                      style={[s.tombolHijau, berakhir && { opacity: 0.5 }]}
                      disabled={berakhir}
                      onPress={() => ajukanTawaran(item, nominalCepat)}
                    >
                      <Text style={s.teksTombol}>
                        {berakhir ? "Lelang Selesai" : `Tawar ${formatRupiah(nominalCepat)}`}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={s.tombolOutline}
                      onPress={() => {
                        setNominalCustom(String(nominalCepat));
                        setBarangDetail(item);
                      }}
                    >
                      <Text style={s.teksOutline}>Detail & Riwayat</Text>
                    </Pressable>

                    <Pressable
                      style={s.tombolBiru}
                      onPress={() => bukaFormEdit(item)}
                    >
                      <Text style={s.teksTombol}>Ubah</Text>
                    </Pressable>

                    <Pressable
                      style={s.tombolMerah}
                      onPress={() => mintaHapus(item)}
                    >
                      <Text style={s.teksTombol}>Hapus</Text>
                    </Pressable>
                  </View>

                  {konfirmasiHapusId === item.id ? (
                    <View style={s.kotakKonfirmasi}>
                      <Text style={s.teksKonfirmasi}>
                        Yakin hapus "{item.judul}"?
                      </Text>
                      <View style={s.baris}>
                        <Pressable
                          style={s.tombolMerah}
                          onPress={() => hapusBarang(item.id)}
                        >
                          <Text style={s.teksTombol}>Ya, Hapus</Text>
                        </Pressable>
                        <Pressable
                          style={[s.tombolUtama, s.tombolAbu]}
                          onPress={() => setKonfirmasiHapusId(null)}
                        >
                          <Text style={s.teksTombol}>Batal</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={barangDetail !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setBarangDetail(null)}
      >
        <View style={s.latarModal}>
          <View style={s.kotakModal}>
            {barangDetail ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={s.judulModal}>{barangDetail.judul}</Text>
                <Text style={s.penjualBarang}>
                  Kategori: {barangDetail.kategori} • Penjual: {barangDetail.penjual}
                </Text>
                <Text style={[s.deskripsiBarang, { marginTop: 8 }]}>
                  {barangDetail.deskripsi}
                </Text>

                <View style={s.kotakHarga}>
                  <Text style={s.labelHarga}>Harga Tertinggi</Text>
                  <Text style={s.nilaiHarga}>
                    {formatRupiah(barangDetail.harga_tertinggi)}
                  </Text>
                  <Text style={s.subHarga}>
                    Kelipatan minimal: {formatRupiah(barangDetail.kelipatan_min)}
                  </Text>
                </View>

                <Text style={s.labelKecil}>Tawar Nominal Bebas (Rp):</Text>
                <View style={s.baris}>
                  <TextInput
                    style={[s.input, { flex: 1, marginBottom: 0 }]}
                    keyboardType="numeric"
                    value={nominalCustom}
                    onChangeText={setNominalCustom}
                    placeholder="Masukkan nominal tawaran"
                  />
                  <Pressable
                    style={s.tombolHijau}
                    onPress={() => {
                      const angka = Number(nominalCustom.replace(/\D/g, "")) || 0;
                      ajukanTawaran(barangDetail, angka);
                    }}
                  >
                    <Text style={s.teksTombol}>Kirim</Text>
                  </Pressable>
                </View>

                <Text style={[s.labelKecil, { marginTop: 14 }]}>
                  Riwayat Penawaran ({barangDetail.riwayat.length}):
                </Text>
                {barangDetail.riwayat.length === 0 ? (
                  <Text style={s.subHarga}>Belum ada tawaran masuk.</Text>
                ) : (
                  barangDetail.riwayat.map((r, idx) => (
                    <View key={`${r.waktu}-${idx}`} style={s.itemRiwayat}>
                      <Text style={s.teksRiwayat}>
                        {r.penawar} — {formatRupiah(r.nominal)}
                      </Text>
                      <Text style={s.waktuRiwayat}>{r.waktu}</Text>
                    </View>
                  ))
                )}

                <View style={{ height: 14 }} />
                <Pressable
                  style={[s.tombolUtama, s.tombolAbu]}
                  onPress={() => setBarangDetail(null)}
                >
                  <Text style={s.teksTombol}>Tutup</Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const JARAK_ATAS_HP = Platform.OS === "web" ? 20 : 44;

const s = StyleSheet.create({
  aman: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  wadah: {
    flex: 1,
  },
  kontenScroll: {
    paddingTop: JARAK_ATAS_HP,
    paddingHorizontal: 16,
    paddingBottom: 36,
    maxWidth: 780,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  headerKiri: {
    flex: 1,
  },
  brand: {
    fontSize: 26,
    fontWeight: "800",
    color: "#ea580c",
    lineHeight: 32,
  },
  tagline: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  tombolPasang: {
    backgroundColor: "#ea580c",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  kartuKontrol: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  },
  labelKecil: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0f172a",
    marginBottom: 10,
  },
  kotakPesan: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  teksPesan: {
    color: "#9a3412",
    fontSize: 13,
    fontWeight: "600",
  },
  kartuForm: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    marginBottom: 14,
  },
  judulForm: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 10,
  },
  baris: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  barisChip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#e2e8f0",
  },
  chipAktif: {
    backgroundColor: "#ea580c",
  },
  teksChip: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  teksChipAktif: {
    color: "#ffffff",
  },
  tombolUpload: {
    backgroundColor: "#0f766e",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  tombolUtama: {
    backgroundColor: "#ea580c",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  tombolAbu: {
    backgroundColor: "#64748b",
  },
  teksTombol: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13,
  },
  infoTeks: {
    textAlign: "center",
    color: "#64748b",
    paddingVertical: 20,
    fontSize: 14,
  },
  kartuBarang: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    marginBottom: 16,
  },
  gambarBarang: {
    width: "100%",
    height: 195,
    backgroundColor: "#e2e8f0",
  },
  isiKartu: {
    padding: 14,
  },
  barisMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  lencanaKategori: {
    backgroundColor: "#ffedd5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  teksKategori: {
    color: "#c2410c",
    fontSize: 11,
    fontWeight: "700",
  },
  sisaWaktu: {
    fontSize: 12,
    fontWeight: "700",
    color: "#15803d",
  },
  waktuHabis: {
    color: "#dc2626",
  },
  judulBarang: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  penjualBarang: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  deskripsiBarang: {
    fontSize: 13,
    color: "#334155",
    marginTop: 6,
    lineHeight: 19,
  },
  kotakHarga: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  labelHarga: {
    fontSize: 11,
    fontWeight: "600",
    color: "#9a3412",
  },
  nilaiHarga: {
    fontSize: 22,
    fontWeight: "800",
    color: "#ea580c",
    marginTop: 2,
  },
  subHarga: {
    fontSize: 12,
    color: "#7c2d12",
    marginTop: 2,
  },
  barisAksi: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  tombolHijau: {
    backgroundColor: "#16a34a",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  tombolOutline: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  teksOutline: {
    color: "#0f172a",
    fontWeight: "700",
    fontSize: 12,
  },
  tombolBiru: {
    backgroundColor: "#0284c7",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  tombolMerah: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  kotakKonfirmasi: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    gap: 8,
  },
  teksKonfirmasi: {
    fontSize: 13,
    fontWeight: "700",
    color: "#991b1b",
  },
  latarModal: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    padding: 16,
  },
  kotakModal: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    maxHeight: "85%",
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  judulModal: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
  },
  itemRiwayat: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  teksRiwayat: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0f172a",
  },
  waktuRiwayat: {
    fontSize: 12,
    color: "#64748b",
  },
});
