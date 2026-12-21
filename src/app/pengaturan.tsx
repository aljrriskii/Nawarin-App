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

type MenuAkun = "saldo" | "profil" | "sandi" | "bantuan";

interface RiwayatSaldo {
  id: string;
  jenis: "TOPUP" | "TARIK" | "TRANSAKSI";
  judul: string;
  nominal: number;
  waktu: string;
}


function formatRupiah(nilai: number): string {
  return "Rp " + Math.max(0, Math.round(nilai)).toLocaleString("id-ID");
}

export default function HalamanPengaturan() {
  const router = useRouter();

  const [sesi, setSesi] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [menuAktif, setMenuAktif] = useState<MenuAkun>("saldo");

  // State Saldo Akun Real
  const [saldo, setSaldo] = useState<number>(0);
  const [riwayatSaldo, setRiwayatSaldo] = useState<RiwayatSaldo[]>([]);
  const [nominalTopup, setNominalTopup] = useState("100000");
  const [tujuanTarik, setTujuanTarik] = useState("");
  const [nominalTarik, setNominalTarik] = useState("");
  const [modeDompet, setModeDompet] = useState<"topup" | "tarik">("topup");
  const [prosesSaldo, setProsesSaldo] = useState(false);
  const [pesanSaldo, setPesanSaldo] = useState("");

  // State Profil
  const [namaTampilan, setNamaTampilan] = useState("");
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);
  const [pesanProfil, setPesanProfil] = useState("");

  // State Sandi
  const [sandiLama, setSandiLama] = useState("");
  const [sandiBaru, setSandiBaru] = useState("");
  const [konfirmasiSandi, setKonfirmasiSandi] = useState("");
  const [menyimpanSandi, setMenyimpanSandi] = useState(false);
  const [pesanSandi, setPesanSandi] = useState("");

  // State Bantuan
  const [faqTerbuka, setFaqTerbuka] = useState<number | null>(0);
  const [emailLogin, setEmailLogin] = useState("");
  const [passwordLogin, setPasswordLogin] = useState("");
  const [sedangLogin, setSedangLogin] = useState(false);
  const [pesanLogin, setPesanLogin] = useState("");
  const [modeAuth, setModeAuth] = useState<"masuk" | "daftar">("masuk");
  const [namaDaftar, setNamaDaftar] = useState("");
  const [peranAktif, setPeranAktif] = useState<"pembeli" | "penjual">("pembeli");
  const [sedangSwap, setSedangSwap] = useState(false);
  const [pesanSwap, setPesanSwap] = useState("");

  const sinkronkanDataUser = (currentUser: User | null) => {
    setUser(currentUser);
    if (!currentUser) {
      setNamaTampilan("Pengguna");
      setSaldo(0);
      setRiwayatSaldo([]);
      return;
    }

    const meta = currentUser.user_metadata ?? {};
    setNamaTampilan(
      String(
        meta.nama ??
          meta.full_name ??
          currentUser.email?.split("@")[0] ??
          "Pengguna"
      )
    );
    const peranLokal = typeof window !== "undefined" && window.localStorage ? window.localStorage.getItem("nawarin_peran_aktif") : null;
    const peranMeta: "pembeli" | "penjual" =
      peranLokal === "penjual" || peranLokal === "pembeli"
        ? peranLokal
        : meta.peran_aktif === "penjual"
        ? "penjual"
        : "pembeli";
    setPeranAktif(peranMeta);
      if (typeof window !== "undefined" && window.localStorage) {
        try {
          window.localStorage.setItem("nawarin_peran_aktif", String(peranMeta));
          window.dispatchEvent(new StorageEvent("storage", { key: "nawarin_peran_aktif", newValue: String(peranMeta) }));
        } catch {}
      }
    const saldoTersimpan = Number(meta.saldo_akun ?? 0);
    setSaldo(Number.isFinite(saldoTersimpan) ? saldoTersimpan : 0);

    const listRiwayat = Array.isArray(meta.riwayat_saldo)
      ? (meta.riwayat_saldo as RiwayatSaldo[])
      : [];
    setRiwayatSaldo(listRiwayat);
  };

  useEffect(() => {
    let aktif = true;

    const muatSesi = async () => {
      const { data } = await supabase.auth.getSession();
      if (!aktif) return;
      const currentSession = data.session ?? null;
      setSesi(currentSession);
      sinkronkanDataUser(currentSession?.user ?? null);      setMemuat(false);
    };

    muatSesi();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!aktif) return;
      setSesi(nextSession ?? null);
      sinkronkanDataUser(nextSession?.user ?? null);
    });

    return () => {
      aktif = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const prosesTopUpSaldo = async () => {
    if (!user) {
      setPesanSaldo("Silakan masuk akun terlebih dahulu untuk mengisi saldo.");
      return;
    }
    const angka = Math.max(0, Number(nominalTopup.replace(/D/g, "")) || 0);
    if (angka < 10000) {
      setPesanSaldo("Minimal isi saldo adalah Rp 10.000.");
      return;
    }

    setProsesSaldo(true);
    setPesanSaldo("");
    try {
      const saldoBaru = saldo + angka;
      const mutasiBaru: RiwayatSaldo = {
        id: "tx-" + Date.now(),
        jenis: "TOPUP",
        judul: "Isi Saldo Akun",
        nominal: angka,
        waktu: new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      const riwayatBaru = [mutasiBaru, ...riwayatSaldo].slice(0, 15);

      const { data, error } = await supabase.auth.updateUser({
        data: {
          saldo_akun: saldoBaru,
          riwayat_saldo: riwayatBaru,
        },
      });

      if (error) {
        setPesanSaldo("Gagal mengisi saldo: " + error.message);
      } else {
        if (data.user) sinkronkanDataUser(data.user);
        setPesanSaldo("Berhasil menambahkan " + formatRupiah(angka) + " ke saldo akun.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanSaldo("Terjadi kesalahan: " + msg);
    } finally {
      setProsesSaldo(false);
    }
  };

  const prosesTarikSaldo = async () => {
    if (!user) {
      setPesanSaldo("Silakan masuk akun terlebih dahulu.");
      return;
    }
    const angka = Math.max(0, Number(nominalTarik.replace(/D/g, "")) || 0);
    if (angka < 10000) {
      setPesanSaldo("Minimal penarikan saldo adalah Rp 10.000.");
      return;
    }
    if (angka > saldo) {
      setPesanSaldo("Saldo akun tidak mencukupi untuk penarikan ini.");
      return;
    }
    if (!tujuanTarik.trim()) {
      setPesanSaldo("Isi nomor rekening bank atau e-wallet tujuan.");
      return;
    }

    setProsesSaldo(true);
    setPesanSaldo("");
    try {
      const saldoBaru = saldo - angka;
      const mutasiBaru: RiwayatSaldo = {
        id: "tx-" + Date.now(),
        jenis: "TARIK",
        judul: "Tarik ke " + tujuanTarik.trim(),
        nominal: angka,
        waktu: new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      const riwayatBaru = [mutasiBaru, ...riwayatSaldo].slice(0, 15);

      const { data, error } = await supabase.auth.updateUser({
        data: {
          saldo_akun: saldoBaru,
          riwayat_saldo: riwayatBaru,
        },
      });

      if (error) {
        setPesanSaldo("Gagal menarik saldo: " + error.message);
      } else {
        if (data.user) sinkronkanDataUser(data.user);
        setNominalTarik("");
        setPesanSaldo("Permintaan penarikan " + formatRupiah(angka) + " tercatat.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanSaldo("Terjadi kesalahan: " + msg);
    } finally {
      setProsesSaldo(false);
    }
  };

  const simpanProfil = async () => {
    if (!user) {
      setPesanProfil("Masuk terlebih dahulu untuk mengubah profil.");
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
        data: { nama: namaBersih, full_name: namaBersih },
      });
      if (error) {
        setPesanProfil("Gagal menyimpan: " + error.message);
      } else {
        if (data.user) sinkronkanDataUser(data.user);
        setPesanProfil("Perubahan profil tersimpan.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanProfil("Terjadi kesalahan: " + msg);
    } finally {
      setMenyimpanProfil(false);
    }
  };

  const simpanSandi = async () => {
    if (!user) {
      setPesanSandi("Masuk terlebih dahulu untuk mengganti sandi.");
      return;
    }
    if (!sandiLama.trim()) {
      setPesanSandi("Masukkan password lama terlebih dahulu.");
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
    if (sandiLama === sandiBaru) {
      setPesanSandi("Password baru harus berbeda dari password lama.");
      return;
    }

    setMenyimpanSandi(true);
    setPesanSandi("");
    try {
      if (user.email) {
        const { error: cekError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: sandiLama,
        });
        if (cekError) {
          setPesanSandi("Password lama tidak sesuai.");
          return;
        }
      }

      const { error } = await supabase.auth.updateUser({ password: sandiBaru });
      if (error) {
        setPesanSandi("Gagal mengganti sandi: " + error.message);
      } else {
        setSandiLama("");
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
  const swapPeranAkun = async (targetPeran?: "pembeli" | "penjual") => {
    const peranBaru: "pembeli" | "penjual" =
      targetPeran ?? (peranAktif === "pembeli" ? "penjual" : "pembeli");

    setPeranAktif(peranBaru);
      if (typeof window !== "undefined" && window.localStorage) {
        try {
          window.localStorage.setItem("nawarin_peran_aktif", String(peranBaru));
          window.dispatchEvent(new StorageEvent("storage", { key: "nawarin_peran_aktif", newValue: String(peranBaru) }));
        } catch {}
      }
    setPesanSwap("");

    if (!user) {
      setPesanSwap(
        "Mode tampilan di-swap ke " +
          (peranBaru === "penjual" ? "Penjual" : "Pembeli") +
          " (masuk akun untuk menyimpan permanen)."
      );
      return;
    }

    setSedangSwap(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { peran_aktif: peranBaru },
      });
      if (error) {
        setPesanSwap("Gagal menyimpan peran: " + error.message);
      } else {
        if (data.user) sinkronkanDataUser(data.user);
        setPesanSwap(
          "Peran aktif di-swap ke " + (peranBaru === "penjual" ? "Penjual" : "Pembeli") + "."
        );
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanSwap("Terjadi kesalahan: " + msg);
    } finally {
      setSedangSwap(false);
    }
  };

  const masukDenganGoogle = async () => {
    setSedangLogin(true);
    setPesanLogin("");
    try {
      const redirectTo =
        typeof window !== "undefined" && window.location?.origin
          ? window.location.origin + "/pengaturan"
          : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: redirectTo ? { redirectTo } : undefined,
      });
      if (error) {
        setPesanLogin("Gagal masuk Google: " + error.message);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanLogin("Terjadi kesalahan: " + msg);
    } finally {
      setSedangLogin(false);
    }
  };

  const masukDenganEmail = async () => {
    if (!emailLogin.trim() || !passwordLogin) {
      setPesanLogin("Isi email dan password terlebih dahulu.");
      return;
    }
    setSedangLogin(true);
    setPesanLogin("");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: emailLogin.trim(),
        password: passwordLogin,
      });
      if (error) {
        setPesanLogin("Gagal masuk: " + error.message);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesanLogin("Terjadi kesalahan: " + msg);
    } finally {
      setSedangLogin(false);
    }
  };


  const daftarDenganEmail = async () => {
    if (!emailLogin.trim() || !passwordLogin) {
      setPesanLogin("Isi email dan password terlebih dahulu.");
      return;
    }
    setSedangLogin(true);
    setPesanLogin("");
    try {
      const { data, error } = await supabase.auth.signUp({
        email: emailLogin.trim().toLowerCase(),
        password: passwordLogin,
        options: {
          data: {
            nama: namaDaftar.trim() || emailLogin.trim().split("@")[0],
            full_name: namaDaftar.trim() || emailLogin.trim().split("@")[0],
          },
        },
      });
      if (error) {
        setPesanLogin("Gagal daftar: " + error.message);
        return;
      }
      if (!data.session) {
        setPesanLogin("Pendaftaran berhasil. Cek email untuk verifikasi lalu masuk.");
        setModeAuth("masuk");
      }
    } catch (e) {
      setPesanLogin("Terjadi kesalahan: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSedangLogin(false);
    }
  };

  const keluarAkun = async () => {
    await supabase.auth.signOut();
    router.replace("/");
  };

  const itemBantuan = [
    {
      tanya: "Kegunaan Saldo Akun Nawarin.com",
      jawab:
        "Saldo akun digunakan sebagai jaminan penawaran lelang dan pembayaran langsung saat memenangkan barang, serta menampung hasil penjualan barang yang kamu lelang.",
    },
    {
      tanya: "Cara pasang barang lelang",
      jawab:
        "Di halaman utama, tekan + Pasang Barang, lengkapi nama barang, kategori, harga awal, kelipatan tawaran, dan foto lalu simpan.",
    },
    {
      tanya: "Cara menawar barang aktif",
      jawab:
        "Buka barang yang diminati pada daftar lelang, lalu masukkan nominal tawaran minimal sesuai kelipatan yang ditentukan.",
    },
  ];

  const namaAktif = String(
    user?.user_metadata?.nama ??
      user?.user_metadata?.full_name ??
      user?.email?.split("@")[0] ??
      "Pengguna Nawarin"
  );
  const emailAktif = user?.email ?? "Belum masuk akun";
  const inisial = namaAktif.trim().charAt(0).toUpperCase() || "N";

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={s.shell}>
          {/* Header Halaman */}
          <View style={s.headerStack}>
            <Pressable
              style={({ pressed }) => [s.backBtn, pressed && s.pressed]}
              onPress={() => router.replace("/")}
            >
              <Text style={s.backIcon}>←</Text>
              <Text style={s.backText}>Kembali</Text>
            </Pressable>
            <Text style={s.headerTitleBelow}>Pengaturan & Dompet Akun</Text>
          </View>

          {/* Kartu Ringkasan Akun & Saldo */}
          <View style={s.accountCard}>
            <View style={s.accountTopRow}>
              <View style={s.avatarBox}>
                <Text style={s.avatarText}>{inisial}</Text>
              </View>
              <View style={s.accountMeta}>
                <View style={s.nameRow}>
                  <Text style={s.accountName} numberOfLines={1}>
                    {memuat ? "Memuat..." : namaAktif}
                  </Text>
                  <View style={[s.statusPill, sesi ? s.statusActive : s.statusGuest]}>
                    <Text style={[s.statusText, sesi ? s.statusActiveText : s.statusGuestText]}>
                      {sesi ? "Terverifikasi" : "Tamu"}
                    </Text>
                  </View>
                </View>
                <Text style={s.accountEmail} numberOfLines={1}>
                  {emailAktif}
                </Text>
              </View>
            </View>

            <View style={s.walletBanner}>
              <View>
                <Text style={s.walletLabel}>Saldo Akun Tersedia</Text>
                <Text style={s.walletAmount}>{formatRupiah(saldo)}</Text>
              </View>
              <Pressable
                style={({ pressed }) => [s.walletQuickBtn, pressed && s.pressed]}
                onPress={() => {
                  setMenuAktif("saldo");
                  setModeDompet("topup");
                }}
              >
                <Text style={s.walletQuickText}>+ Isi Saldo</Text>
              </Pressable>
            </View>
          </View>

          {/* Swap Peran Akun */}
          <View style={s.card}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>Swap Peran Akun</Text>
                <Text style={s.cardDesc}>
                  Tetap menggunakan satu akun yang sama, cukup swap peran saat menguji alur Pembeli atau Penjual.
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [
                  s.walletQuickBtn,
                  sedangSwap && s.disabledBtn,
                  pressed && s.pressed,
                ]}
                onPress={() => swapPeranAkun()}
                disabled={sedangSwap}
              >
                <Text style={s.walletQuickText}>
                  {sedangSwap ? "Swap..." : "⇄ Swap"}
                </Text>
              </Pressable>
            </View>

            <View style={s.subSwitchRow}>
              <Pressable
                style={[s.subSwitchBtn, peranAktif === "pembeli" && s.subSwitchBtnActive]}
                onPress={() => swapPeranAkun("pembeli")}
                disabled={sedangSwap}
              >
                <Text style={[s.subSwitchText, peranAktif === "pembeli" && s.subSwitchTextActive]}>
                  Mode Pembeli
                </Text>
              </Pressable>
              <Pressable
                style={[s.subSwitchBtn, peranAktif === "penjual" && s.subSwitchBtnActive]}
                onPress={() => swapPeranAkun("penjual")}
                disabled={sedangSwap}
              >
                <Text style={[s.subSwitchText, peranAktif === "penjual" && s.subSwitchTextActive]}>
                  Mode Penjual
                </Text>
              </Pressable>
            </View>

            {pesanSwap ? (
              <View style={[s.noticeBox, { marginBottom: 0 }]}>
                <Text style={s.noticeText}>{pesanSwap}</Text>
              </View>
            ) : null}
          </View>

          {!sesi && !memuat ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>
                {modeAuth === "daftar" ? "Daftar Akun Nawarin" : "Masuk Akun Nawarin"}
              </Text>
              <Text style={s.cardDesc}>
                {modeAuth === "daftar"
                  ? "Buat akun baru dengan email & password atau lanjut lewat Google."
                  : "Masuk dengan akun Google atau email & password agar saldo dan peran tersimpan ke akunmu."}
              </Text>

              <View style={[s.navRow, { marginTop: 8, marginBottom: 10 }]}>
                <Pressable
                  style={[s.navPill, modeAuth === "masuk" && s.navPillActive]}
                  onPress={() => {
                    setModeAuth("masuk");
                    setPesanLogin("");
                  }}
                >
                  <Text style={[s.navPillText, modeAuth === "masuk" && s.navPillTextActive]}>
                    Masuk
                  </Text>
                </Pressable>
                <Pressable
                  style={[s.navPill, modeAuth === "daftar" && s.navPillActive]}
                  onPress={() => {
                    setModeAuth("daftar");
                    setPesanLogin("");
                  }}
                >
                  <Text style={[s.navPillText, modeAuth === "daftar" && s.navPillTextActive]}>
                    Daftar Akun
                  </Text>
                </Pressable>
              </View>

              <Pressable
                style={({ pressed }) => [
                  s.primaryBtn,
                  sedangLogin && s.disabledBtn,
                  pressed && s.pressed,
                ]}
                onPress={masukDenganGoogle}
                disabled={sedangLogin}
              >
                <Text style={s.primaryBtnText}>
                  {sedangLogin ? "Mengalihkan..." : "Masuk dengan Google"}
                </Text>
              </Pressable>

              <View style={{ marginTop: 14, gap: 10 }}>
                {modeAuth === "daftar" ? (
                  <View>
                    <Text style={s.label}>Nama Lengkap</Text>
                    <TextInput
                      value={namaDaftar}
                      onChangeText={setNamaDaftar}
                      placeholder="Nama kamu"
                      placeholderTextColor="#94a3b8"
                      style={s.input}
                    />
                  </View>
                ) : null}
                <View>
                  <Text style={s.label}>Email</Text>
                  <TextInput
                    value={emailLogin}
                    onChangeText={setEmailLogin}
                    placeholder="nama@gmail.com"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={s.input}
                  />
                </View>
                <View>
                  <Text style={s.label}>Password</Text>
                  <TextInput
                    value={passwordLogin}
                    onChangeText={setPasswordLogin}
                    placeholder={modeAuth === "daftar" ? "Minimal 6 karakter" : "Masukkan password"}
                    placeholderTextColor="#94a3b8"
                    secureTextEntry
                    style={s.input}
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    s.backBtn,
                    { justifyContent: "center", paddingVertical: 10 },
                    sedangLogin && s.disabledBtn,
                    pressed && s.pressed,
                  ]}
                  onPress={modeAuth === "daftar" ? daftarDenganEmail : masukDenganEmail}
                  disabled={sedangLogin}
                >
                  <Text style={s.backText}>
                    {sedangLogin
                      ? "Memproses..."
                      : modeAuth === "daftar"
                      ? "Daftar Akun"
                      : "Masuk dengan Email"}
                  </Text>
                </Pressable>
              </View>

              {pesanLogin ? (
                <View style={[s.noticeBox, { marginTop: 12, marginBottom: 0 }]}>
                  <Text style={s.noticeText}>{pesanLogin}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Navigasi Bagian */}
          <View style={s.navRow}>
            <Pressable
              style={[s.navPill, menuAktif === "saldo" && s.navPillActive]}
              onPress={() => setMenuAktif("saldo")}
            >
              <Text style={[s.navPillText, menuAktif === "saldo" && s.navPillTextActive]}>
                Saldo
              </Text>
            </Pressable>

            <Pressable
              style={[s.navPill, menuAktif === "profil" && s.navPillActive]}
              onPress={() => setMenuAktif("profil")}
            >
              <Text style={[s.navPillText, menuAktif === "profil" && s.navPillTextActive]}>
                Profil
              </Text>
            </Pressable>

            <Pressable
              style={[s.navPill, menuAktif === "sandi" && s.navPillActive]}
              onPress={() => setMenuAktif("sandi")}
            >
              <Text style={[s.navPillText, menuAktif === "sandi" && s.navPillTextActive]}>
                Sandi
              </Text>
            </Pressable>

            <Pressable
              style={[s.navPill, menuAktif === "bantuan" && s.navPillActive]}
              onPress={() => setMenuAktif("bantuan")}
            >
              <Text style={[s.navPillText, menuAktif === "bantuan" && s.navPillTextActive]}>
                Bantuan
              </Text>
            </Pressable>
          </View>

          {/* Bagian Saldo Akun */}
          {sesi && menuAktif === "saldo" && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Kelola Saldo Akun</Text>
              <Text style={s.cardDesc}>
                Gunakan saldo untuk menawar lelang dengan cepat atau tarik dana hasil penjualan barang.
              </Text>

              <View style={s.subSwitchRow}>
                <Pressable
                  style={[s.subSwitchBtn, modeDompet === "topup" && s.subSwitchBtnActive]}
                  onPress={() => {
                    setModeDompet("topup");
                    setPesanSaldo("");
                  }}
                >
                  <Text style={[s.subSwitchText, modeDompet === "topup" && s.subSwitchTextActive]}>
                    Isi Saldo (Top Up)
                  </Text>
                </Pressable>
                <Pressable
                  style={[s.subSwitchBtn, modeDompet === "tarik" && s.subSwitchBtnActive]}
                  onPress={() => {
                    setModeDompet("tarik");
                    setPesanSaldo("");
                  }}
                >
                  <Text style={[s.subSwitchText, modeDompet === "tarik" && s.subSwitchTextActive]}>
                    Tarik Saldo
                  </Text>
                </Pressable>
              </View>

              {modeDompet === "topup" ? (
                <View>
                  <Text style={s.label}>Pilih Nominal Cepat</Text>
                  <View style={s.presetGrid}>
                    {["50000", "100000", "250000", "500000"].map((nom) => {
                      const terpilih = nominalTopup === nom;
                      return (
                        <Pressable
                          key={nom}
                          style={[s.presetPill, terpilih && s.presetPillActive]}
                          onPress={() => setNominalTopup(nom)}
                        >
                          <Text style={[s.presetText, terpilih && s.presetTextActive]}>
                            {formatRupiah(Number(nom))}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={s.fieldGroup}>
                    <Text style={s.label}>Nominal Isi Saldo (Rp)</Text>
                    <TextInput
                      value={nominalTopup}
                      onChangeText={setNominalTopup}
                      keyboardType="numeric"
                      placeholder="Minimal 10000"
                      placeholderTextColor="#94a3b8"
                      style={s.input}
                    />
                  </View>

                  {pesanSaldo ? (
                    <View style={s.noticeBox}>
                      <Text style={s.noticeText}>{pesanSaldo}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [
                      s.primaryBtn,
                      prosesSaldo && s.disabledBtn,
                      pressed && s.pressed,
                    ]}
                    onPress={prosesTopUpSaldo}
                    disabled={prosesSaldo}
                  >
                    <Text style={s.primaryBtnText}>
                      {prosesSaldo ? "Memproses..." : "Tambah Saldo Sekarang"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View>
                  <View style={s.fieldGroup}>
                    <Text style={s.label}>Rekening Bank / E-Wallet Tujuan</Text>
                    <TextInput
                      value={tujuanTarik}
                      onChangeText={setTujuanTarik}
                      placeholder="Contoh: BSI 7123456789 a.n. Nama Kamu"
                      placeholderTextColor="#94a3b8"
                      style={s.input}
                    />
                  </View>

                  <View style={s.fieldGroup}>
                    <Text style={s.label}>Nominal Penarikan (Rp)</Text>
                    <TextInput
                      value={nominalTarik}
                      onChangeText={setNominalTarik}
                      keyboardType="numeric"
                      placeholder="Maksimal sesuai saldo tersedia"
                      placeholderTextColor="#94a3b8"
                      style={s.input}
                    />
                  </View>

                  {pesanSaldo ? (
                    <View style={s.noticeBox}>
                      <Text style={s.noticeText}>{pesanSaldo}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [
                      s.primaryBtn,
                      prosesSaldo && s.disabledBtn,
                      pressed && s.pressed,
                    ]}
                    onPress={prosesTarikSaldo}
                    disabled={prosesSaldo}
                  >
                    <Text style={s.primaryBtnText}>
                      {prosesSaldo ? "Memproses..." : "Ajukan Penarikan Saldo"}
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Riwayat Mutasi Saldo */}
              <View style={s.historySection}>
                <Text style={s.historyTitle}>Riwayat Mutasi Saldo ({riwayatSaldo.length})</Text>
                {riwayatSaldo.length === 0 ? (
                  <Text style={s.historyEmpty}>Belum ada aktivitas isi atau tarik saldo.</Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {riwayatSaldo.map((item) => {
                      const masuk = item.jenis === "TOPUP";
                      return (
                        <View key={item.id} style={s.historyRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.historyItemTitle} numberOfLines={1}>
                              {item.judul}
                            </Text>
                            <Text style={s.historyItemTime}>{item.waktu}</Text>
                          </View>
                          <Text style={[s.historyAmount, masuk ? s.amountIn : s.amountOut]}>
                            {masuk ? "+" : "-"}
                            {formatRupiah(item.nominal)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Bagian Profil */}
          {menuAktif === "profil" && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Profil Akun</Text>
              <Text style={s.cardDesc}>
                Nama ini tampil pada barang lelang yang kamu pasang dan daftar penawaran.
              </Text>

              <View style={s.fieldGroup}>
                <Text style={s.label}>Nama Tampilan</Text>
                <TextInput
                  value={namaTampilan}
                  onChangeText={setNamaTampilan}
                  placeholder="Masukkan nama tampilan"
                  placeholderTextColor="#94a3b8"
                  style={s.input}
                />
              </View>

              <View style={s.fieldGroup}>
                <Text style={s.label}>Email Akun</Text>
                <View style={s.readonlyBox}>
                  <Text style={s.readonlyText} numberOfLines={1}>
                    {emailAktif}
                  </Text>
                </View>
              </View>

              {pesanProfil ? (
                <View style={s.noticeBox}>
                  <Text style={s.noticeText}>{pesanProfil}</Text>
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  s.primaryBtn,
                  menyimpanProfil && s.disabledBtn,
                  pressed && s.pressed,
                ]}
                onPress={simpanProfil}
                disabled={menyimpanProfil}
              >
                <Text style={s.primaryBtnText}>
                  {menyimpanProfil ? "Menyimpan..." : "Simpan Perubahan"}
                </Text>
              </Pressable>

              {sesi ? (
                <View style={s.footerAction}>
                  <Pressable
                    style={({ pressed }) => [s.logoutBtn, pressed && s.pressed]}
                    onPress={keluarAkun}
                  >
                    <Text style={s.logoutBtnText}>Keluar dari Akun</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}

          {/* Bagian Ganti Sandi */}
          {menuAktif === "sandi" && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Ganti Sandi</Text>
              <Text style={s.cardDesc}>
                Masukkan password lama terlebih dahulu sebelum menyimpan password baru.
              </Text>

              <View style={s.fieldGroup}>
                <Text style={s.label}>Password Lama</Text>
                <TextInput
                  value={sandiLama}
                  onChangeText={setSandiLama}
                  placeholder="Masukkan password lama"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  style={s.input}
                />
              </View>

              <View style={s.fieldGroup}>
                <Text style={s.label}>Password Baru</Text>
                <TextInput
                  value={sandiBaru}
                  onChangeText={setSandiBaru}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  style={s.input}
                />
              </View>

              <View style={s.fieldGroup}>
                <Text style={s.label}>Konfirmasi Password Baru</Text>
                <TextInput
                  value={konfirmasiSandi}
                  onChangeText={setKonfirmasiSandi}
                  placeholder="Ulangi password baru"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  style={s.input}
                />
              </View>

              {pesanSandi ? (
                <View style={s.noticeBox}>
                  <Text style={s.noticeText}>{pesanSandi}</Text>
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  s.primaryBtn,
                  menyimpanSandi && s.disabledBtn,
                  pressed && s.pressed,
                ]}
                onPress={simpanSandi}
                disabled={menyimpanSandi}
              >
                <Text style={s.primaryBtnText}>
                  {menyimpanSandi ? "Memperbarui..." : "Perbarui Sandi"}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Bagian Bantuan */}
          {menuAktif === "bantuan" && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Bantuan</Text>
              <Text style={s.cardDesc}>
                Panduan singkat seputar saldo akun, lelang, dan penawaran.
              </Text>

              <View style={s.faqList}>
                {itemBantuan.map((item, index) => {
                  const aktif = faqTerbuka === index;
                  return (
                    <View key={item.tanya} style={s.faqItem}>
                      <Pressable
                        style={s.faqTrigger}
                        onPress={() => setFaqTerbuka(aktif ? null : index)}
                      >
                        <Text style={s.faqQuestion}>{item.tanya}</Text>
                        <Text style={s.faqPlus}>{aktif ? "−" : "+"}</Text>
                      </Pressable>
                      {aktif ? <Text style={s.faqAnswer}>{item.jawab}</Text> : null}
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f6f7f9",
  },
  scrollContent: {
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  shell: {
    width: "100%",
    maxWidth: 580,
    alignSelf: "center",
    gap: 12,
  },
  headerStack: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    paddingVertical: 2,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  backIcon: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
  },
  backText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },
  headerTitleBelow: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    letterSpacing: -0.3,
  },
  accountCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 14,
    gap: 12,
  },
  accountTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#ea580c",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#ffffff",
    fontSize: 19,
    fontWeight: "800",
  },
  accountMeta: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  accountName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    flexShrink: 1,
  },
  accountEmail: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusActive: {
    backgroundColor: "#dcfce7",
  },
  statusGuest: {
    backgroundColor: "#f1f5f9",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  statusActiveText: {
    color: "#15803d",
  },
  statusGuestText: {
    color: "#475569",
  },
  walletBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fed7aa",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  walletLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9a3412",
  },
  walletAmount: {
    fontSize: 19,
    fontWeight: "800",
    color: "#ea580c",
    marginTop: 2,
  },
  walletQuickBtn: {
    backgroundColor: "#ea580c",
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  walletQuickText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  navRow: {
    flexDirection: "row",
    backgroundColor: "#e9edf2",
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  navPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
  },
  navPillActive: {
    backgroundColor: "#ffffff",
  },
  navPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748b",
  },
  navPillTextActive: {
    color: "#0f172a",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  cardDesc: {
    fontSize: 13,
    color: "#64748b",
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 14,
  },
  subSwitchRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  subSwitchBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  subSwitchBtnActive: {
    borderColor: "#fdba74",
    backgroundColor: "#fff7ed",
  },
  subSwitchText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748b",
  },
  subSwitchTextActive: {
    color: "#ea580c",
  },
  presetGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  presetPill: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  presetPillActive: {
    borderColor: "#ea580c",
    backgroundColor: "#fff7ed",
  },
  presetText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  presetTextActive: {
    color: "#ea580c",
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  readonlyBox: {
    borderWidth: 1,
    borderColor: "#edf2f7",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#f8fafc",
  },
  readonlyText: {
    fontSize: 13,
    color: "#64748b",
  },
  noticeBox: {
    backgroundColor: "#fff7ed",
    borderLeftWidth: 3,
    borderLeftColor: "#ea580c",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9a3412",
  },
  primaryBtn: {
    backgroundColor: "#ea580c",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  disabledBtn: {
    opacity: 0.65,
  },
  historySection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  historyTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 8,
  },
  historyEmpty: {
    fontSize: 12,
    color: "#94a3b8",
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 10,
  },
  historyItemTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1e293b",
  },
  historyItemTime: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 1,
  },
  historyAmount: {
    fontSize: 12,
    fontWeight: "800",
  },
  amountIn: {
    color: "#15803d",
  },
  amountOut: {
    color: "#dc2626",
  },
  footerAction: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  logoutBtn: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  logoutBtnText: {
    color: "#dc2626",
    fontSize: 13,
    fontWeight: "700",
  },
  faqList: {
    gap: 8,
  },
  faqItem: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#fafafa",
  },
  faqTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  faqPlus: {
    fontSize: 16,
    fontWeight: "700",
    color: "#64748b",
  },
  faqAnswer: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 18,
    marginTop: 8,
  },
  pressed: {
    opacity: 0.8,
  },
});
