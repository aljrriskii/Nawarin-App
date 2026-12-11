import { useEffect, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

type MenuProfil = "dashboard" | "sandi" | "bantuan";

export default function HalamanProfil() {
  const router = useRouter();

  const [sesi, setSesi] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [memuatSesi, setMemuatSesi] = useState(true);

  const [menuAktif, setMenuAktif] = useState<MenuProfil>("dashboard");
  const [namaTampilan, setNamaTampilan] = useState("");
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);
  const [pesanProfil, setPesanProfil] = useState("");

  const [sandiBaru, setSandiBaru] = useState("");
  const [konfirmasiSandi, setKonfirmasiSandi] = useState("");
  const [menyimpanSandi, setMenyimpanSandi] = useState(false);
  const [pesanSandi, setPesanSandi] = useState("");

  const [bantuanTerbuka, setBantuanTerbuka] = useState<number | null>(0);

  useEffect(() => {
    let aktif = true;

    const ambilSesi = async () => {
      const { data } = await supabase.auth.getSession();
      if (!aktif) return;
      const currentSession = data.session ?? null;
      const currentUser = currentSession?.user ?? null;
      setSesi(currentSession);
      setUser(currentUser);
      const namaAwal =
        String(currentUser?.user_metadata?.nama ?? currentUser?.email?.split("@")[0] ?? "Pengguna");
      setNamaTampilan(namaAwal);
      setMemuatSesi(false);
    };

    ambilSesi();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!aktif) return;
      const nextUser = nextSession?.user ?? null;
      setSesi(nextSession ?? null);
      setUser(nextUser);
      if (nextUser) {
        setNamaTampilan(
          String(nextUser.user_metadata?.nama ?? nextUser.email?.split("@")[0] ?? "Pengguna")
        );
      }
    });

    return () => {
      aktif = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const simpanProfil = async () => {
    if (!user) {
      setPesanProfil("Silakan masuk terlebih dahulu untuk mengubah profil.");
      return;
    }
    const namaBersih = namaTampilan.trim();
    if (namaBersih.length < 2) {
      setPesanProfil("Nama tampilan minimal 2 karakter.");
      return;
    }

    setMenyimpanProfil(true);
    setPesanProfil("");
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { nama: namaBersih },
      });
      if (error) {
        setPesanProfil("Gagal memperbarui profil: " + error.message);
      } else {
        if (data.user) setUser(data.user);
        setPesanProfil("Nama profil berhasil diperbarui.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanProfil("Terjadi kesalahan: " + msg);
    } finally {
      setMenyimpanProfil(false);
    }
  };

  const gantiSandi = async () => {
    if (!user) {
      setPesanSandi("Silakan masuk terlebih dahulu untuk mengganti sandi.");
      return;
    }
    if (sandiBaru.length < 6) {
      setPesanSandi("Password baru minimal 6 karakter.");
      return;
    }
    if (sandiBaru !== konfirmasiSandi) {
      setPesanSandi("Konfirmasi password tidak cocok.");
      return;
    }

    setMenyimpanSandi(true);
    setPesanSandi("");
    try {
      const { error } = await supabase.auth.updateUser({ password: sandiBaru });
      if (error) {
        setPesanSandi("Gagal mengganti sandi: " + error.message);
      } else {
        setSandiBaru("");
        setKonfirmasiSandi("");
        setPesanSandi("Password berhasil diperbarui.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanSandi("Terjadi kesalahan: " + msg);
    } finally {
      setMenyimpanSandi(false);
    }
  };

  const keluarAkun = async () => {
    await supabase.auth.signOut();
    router.replace("/");
  };

  const daftarBantuan = [
    {
      tanya: "Bagaimana cara memasang barang lelang baru?",
      jawab:
        "Kembali ke halaman utama, tekan tombol + Pasang Barang, lalu isi nama barang, kategori, harga awal, kelipatan tawaran, dan foto barang.",
    },
    {
      tanya: "Bagaimana cara mengajukan tawaran (bid)?",
      jawab:
        "Pilih barang lelang yang sedang aktif pada daftar, lalu masukkan nominal tawaran yang lebih tinggi dari tawaran tertinggi saat ini.",
    },
    {
      tanya: "Bagaimana cara mengganti nama tampilan atau password?",
      jawab:
        "Gunakan tab Dashboard Profil untuk mengubah nama tampilan, atau tab Ganti Sandi untuk memperbarui password akun login kamu.",
    },
  ];

  const emailAktif = user?.email ?? "Belum masuk";
  const namaAktif =
    String(user?.user_metadata?.nama ?? user?.email?.split("@")[0] ?? "Tamu");
  const inisial = namaAktif.trim().charAt(0).toUpperCase() || "N";

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <Pressable style={styles.tombolKembali} onPress={() => router.back()}>
            <Text style={styles.teksKembali}>← Kembali</Text>
          </Pressable>
          <Text style={styles.judulHalaman}>Profil & Akun</Text>
          <Pressable style={styles.tombolPengaturan} onPress={() => router.push("/pengaturan")}>
            <Text style={styles.teksPengaturan}>⚙</Text>
          </Pressable>
        </View>

        <View style={styles.kartuRingkasan}>
          <View style={styles.avatar}>
            <Text style={styles.teksAvatar}>{inisial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.namaAkun}>
              {memuatSesi ? "Memuat akun..." : namaAktif}
            </Text>
            <Text style={styles.emailAkun}>{emailAktif}</Text>
            <View style={styles.badgeStatus}>
              <Text style={styles.teksBadge}>
                {sesi ? "Akun Terhubung" : "Mode Tamu"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.tabBar}>
          <Pressable
            style={[styles.tabItem, menuAktif === "dashboard" && styles.tabAktif]}
            onPress={() => setMenuAktif("dashboard")}
          >
            <Text style={[styles.teksTab, menuAktif === "dashboard" && styles.teksTabAktif]}>
              Dashboard Profil
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabItem, menuAktif === "sandi" && styles.tabAktif]}
            onPress={() => setMenuAktif("sandi")}
          >
            <Text style={[styles.teksTab, menuAktif === "sandi" && styles.teksTabAktif]}>
              Ganti Sandi
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabItem, menuAktif === "bantuan" && styles.tabAktif]}
            onPress={() => setMenuAktif("bantuan")}
          >
            <Text style={[styles.teksTab, menuAktif === "bantuan" && styles.teksTabAktif]}>
              Bantuan
            </Text>
          </Pressable>
        </View>

        {menuAktif === "dashboard" && (
          <View style={styles.kartuKonten}>
            <Text style={styles.judulBagian}>Dashboard Profil</Text>
            <Text style={styles.subJudulBagian}>
              Kelola identitas akun yang tampil saat memasang barang maupun mengajukan tawaran.
            </Text>

            <View style={styles.barisStatistik}>
              <View style={styles.kotakStat}>
                <Text style={styles.labelStat}>Status Sesi</Text>
                <Text style={styles.nilaiStat}>{sesi ? "Aktif" : "Tamu"}</Text>
              </View>
              <View style={styles.kotakStat}>
                <Text style={styles.labelStat}>Nama Tampilan</Text>
                <Text style={styles.nilaiStat} numberOfLines={1}>
                  {namaAktif}
                </Text>
              </View>
            </View>

            <Text style={styles.labelInput}>Nama Tampilan</Text>
            <TextInput
              value={namaTampilan}
              onChangeText={setNamaTampilan}
              placeholder="Masukkan nama tampilan"
              placeholderTextColor="#94a3b8"
              style={styles.input}
            />

            {pesanProfil ? <Text style={styles.pesanInfo}>{pesanProfil}</Text> : null}

            <Pressable
              style={[styles.tombolUtama, menyimpanProfil && { opacity: 0.7 }]}
              onPress={simpanProfil}
              disabled={menyimpanProfil}
            >
              <Text style={styles.teksTombolUtama}>
                {menyimpanProfil ? "Menyimpan..." : "Simpan Profil"}
              </Text>
            </Pressable>

            {sesi ? (
              <Pressable style={styles.tombolKeluar} onPress={keluarAkun}>
                <Text style={styles.teksKeluar}>Keluar dari Akun</Text>
              </Pressable>
            ) : (
              <Pressable style={styles.tombolSekunder} onPress={() => router.replace("/")}>
                <Text style={styles.teksSekunder}>Ke Halaman Masuk / Beranda</Text>
              </Pressable>
            )}
          </View>
        )}

        {menuAktif === "sandi" && (
          <View style={styles.kartuKonten}>
            <Text style={styles.judulBagian}>Ganti Sandi</Text>
            <Text style={styles.subJudulBagian}>
              Perbarui password login akun kamu secara berkala agar tetap aman.
            </Text>

            <Text style={styles.labelInput}>Password Baru (min. 6 karakter)</Text>
            <TextInput
              value={sandiBaru}
              onChangeText={setSandiBaru}
              placeholder="Masukkan password baru"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              style={styles.input}
            />

            <Text style={styles.labelInput}>Ulangi Password Baru</Text>
            <TextInput
              value={konfirmasiSandi}
              onChangeText={setKonfirmasiSandi}
              placeholder="Ulangi password baru"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              style={styles.input}
            />

            {pesanSandi ? <Text style={styles.pesanInfo}>{pesanSandi}</Text> : null}

            <Pressable
              style={[styles.tombolUtama, menyimpanSandi && { opacity: 0.7 }]}
              onPress={gantiSandi}
              disabled={menyimpanSandi}
            >
              <Text style={styles.teksTombolUtama}>
                {menyimpanSandi ? "Memperbarui..." : "Simpan Password Baru"}
              </Text>
            </Pressable>
          </View>
        )}

        {menuAktif === "bantuan" && (
          <View style={styles.kartuKonten}>
            <Text style={styles.judulBagian}>Pusat Bantuan</Text>
            <Text style={styles.subJudulBagian}>
              Panduan singkat penggunaan fitur utama di Nawarin.com.
            </Text>

            <View style={{ gap: 10, marginTop: 12 }}>
              {daftarBantuan.map((item, idx) => {
                const terbuka = bantuanTerbuka === idx;
                return (
                  <View key={item.tanya} style={styles.kotakFaq}>
                    <Pressable
                      style={styles.headerFaq}
                      onPress={() => setBantuanTerbuka(terbuka ? null : idx)}
                    >
                      <Text style={styles.tanyaFaq}>{item.tanya}</Text>
                      <Text style={styles.ikonFaq}>{terbuka ? "−" : "+"}</Text>
                    </Pressable>
                    {terbuka ? <Text style={styles.jawabFaq}>{item.jawab}</Text> : null}
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  container: {
    padding: 16,
    paddingBottom: 36,
    maxWidth: 680,
    width: "100%",
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  tombolKembali: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  teksKembali: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  judulHalaman: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  tombolPengaturan: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  teksPengaturan: {
    fontSize: 16,
    color: "#0f172a",
  },
  kartuRingkasan: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#ea580c",
    alignItems: "center",
    justifyContent: "center",
  },
  teksAvatar: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "800",
  },
  namaAkun: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  emailAkun: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 2,
  },
  badgeStatus: {
    alignSelf: "flex-start",
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 6,
  },
  teksBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#c2410c",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
    borderRadius: 12,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
  },
  tabAktif: {
    backgroundColor: "#ffffff",
  },
  teksTab: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  teksTabAktif: {
    color: "#0f172a",
  },
  kartuKonten: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  judulBagian: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  subJudulBagian: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 4,
    lineHeight: 19,
  },
  barisStatistik: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    marginBottom: 14,
  },
  kotakStat: {
    flex: 1,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 12,
  },
  labelStat: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600",
  },
  nilaiStat: {
    fontSize: 14,
    color: "#0f172a",
    fontWeight: "800",
    marginTop: 4,
  },
  labelInput: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#ffffff",
    marginBottom: 10,
  },
  pesanInfo: {
    fontSize: 12,
    fontWeight: "600",
    color: "#ea580c",
    marginBottom: 10,
  },
  tombolUtama: {
    backgroundColor: "#ea580c",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  teksTombolUtama: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  tombolKeluar: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  teksKeluar: {
    color: "#dc2626",
    fontSize: 13,
    fontWeight: "700",
  },
  tombolSekunder: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  teksSekunder: {
    color: "#0f172a",
    fontSize: 13,
    fontWeight: "700",
  },
  kotakFaq: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 12,
    backgroundColor: "#f8fafc",
  },
  headerFaq: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  tanyaFaq: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  ikonFaq: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ea580c",
  },
  jawabFaq: {
    fontSize: 12,
    color: "#475569",
    marginTop: 8,
    lineHeight: 18,
  },
});
