import { useEffect, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

type GerbangAuthProps = {
  modeAwal?: "masuk" | "daftar";
  onMasukBerhasil?: (user: User) => void;
  onBatal?: () => void;
};

function LogoGoogleMulti() {
  return (
    <View style={{ width: 22, height: 22, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderTopWidth: 3.5,
          borderRightWidth: 3.5,
          borderBottomWidth: 3.5,
          borderLeftWidth: 3.5,
          borderTopColor: "#EA4335",
          borderRightColor: "#4285F4",
          borderBottomColor: "#34A853",
          borderLeftColor: "#FBBC05",
          transform: [{ rotate: "-18deg" }],
          justifyContent: "center",
          alignItems: "flex-end",
        }}
      >
        <View
          style={{
            width: 9,
            height: 3.5,
            backgroundColor: "#4285F4",
            marginRight: -3,
            transform: [{ rotate: "18deg" }],
          }}
        />
      </View>
    </View>
  );
}
function IkonMataGaris({ terlihat }: { terlihat: boolean }) {
  return (
    <View style={{ width: 22, height: 16, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: 20,
          height: 12,
          borderRadius: 10,
          borderWidth: 1.8,
          borderColor: terlihat ? "#ea580c" : "#475569",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: 5.5,
            height: 5.5,
            borderRadius: 3,
            backgroundColor: terlihat ? "#ea580c" : "#475569",
          }}
        />
      </View>
      {terlihat ? (
        <View
          style={{
            position: "absolute",
            width: 22,
            height: 1.8,
            backgroundColor: "#ea580c",
            transform: [{ rotate: "-32deg" }],
          }}
        />
      ) : null}
    </View>
  );
}
export function ambilNamaPengguna(user: User | null): string {
  if (!user) return "User";
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const namaMeta = String(
    meta?.nama ?? meta?.nama_lengkap ?? meta?.full_name ?? meta?.name ?? ""
  ).trim();
  if (namaMeta) return namaMeta;
  if (user.email) return user.email.split("@")[0];
  return "User";
}

export function useSesiAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [memuatSesi, setMemuatSesi] = useState(true);

  useEffect(() => {
    let aktif = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!aktif) return;
      setSession(data.session ?? null);
      setMemuatSesi(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, sesiBaru) => {
      if (!aktif) return;
      setSession(sesiBaru);
      setMemuatSesi(false);
    });

    return () => {
      aktif = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const keluar = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  const user = session?.user ?? null;
  const namaUser = ambilNamaPengguna(user);

  return { session, user, namaUser, memuatSesi, keluar };
}

const PILIHAN_PEKERJAAN = [
  "Pelajar / Mahasiswa",
  "Karyawan Swasta",
  "Pegawai Negeri Sipil (PNS)",
  "Wiraswasta / Pengusaha",
  "Profesional / Freelancer",
  "Lainnya",
];

export default function HalamanAuth({
  modeAwal = "masuk",
  onMasukBerhasil,
  onBatal,
}: GerbangAuthProps) {
  const { width } = useWindowDimensions();
  const layarLebar = width >= 820;

  const [modeDaftar, setModeDaftar] = useState(modeAwal === "daftar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");
  const [lihatPassword, setLihatPassword] = useState(false);
  const [lihatKonfirmasi, setLihatKonfirmasi] = useState(false);

  // Data Pribadi (sesuai referensi pendaftaran)
  const [kewarganegaraan, setKewarganegaraan] = useState<"WNI" | "WNA">("WNI");
  const [nik, setNik] = useState("");
  const [namaLengkap, setNamaLengkap] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState<"Laki - Laki" | "Perempuan">("Laki - Laki");
  const [tempatLahir, setTempatLahir] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("");
  const [jenisPekerjaan, setJenisPekerjaan] = useState(PILIHAN_PEKERJAAN[0]);
  const [noHp, setNoHp] = useState("");
  const [alamatKtp, setAlamatKtp] = useState("");
  const [provinsi, setProvinsi] = useState("");
  const [kotaKabupaten, setKotaKabupaten] = useState("");
  const [kecamatan, setKecamatan] = useState("");
  const [kelurahanDesa, setKelurahanDesa] = useState("");
  const [kantorPemeriksa, setKantorPemeriksa] = useState("");

  // Kelengkapan Dokumen KTP
  const [ktpPreviewUri, setKtpPreviewUri] = useState("");
  const [ktpUrlTersimpan, setKtpUrlTersimpan] = useState("");
  const [ktpNamaFile, setKtpNamaFile] = useState("");
  const [mengunggahKtp, setMengunggahKtp] = useState(false);

  // Persetujuan
  const [setujuSyarat, setSetujuSyarat] = useState(false);

  const [memproses, setMemproses] = useState(false);
  const [memprosesGoogle, setMemprosesGoogle] = useState(false);
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    setModeDaftar(modeAwal === "daftar");
  }, [modeAwal]);

  const pilihDanUnggahKtp = async () => {
    try {
      const hasil = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
      });

      if (hasil.canceled || !hasil.assets || hasil.assets.length === 0) return;

      const aset = hasil.assets[0];
      if (aset.fileSize && aset.fileSize > 2.5 * 1024 * 1024) {
        setPesan("Ukuran file KTP maksimal 2,5 MB.");
        return;
      }

      const ekstensi = (aset.fileName?.split(".").pop() || aset.uri.split(".").pop() || "jpg")
        .split("?")[0]
        .toLowerCase();
      if (!["png", "jpg", "jpeg"].includes(ekstensi)) {
        setPesan("Tipe file KTP harus .png, .jpg, atau .jpeg.");
        return;
      }

      const mimeType = aset.mimeType || (ekstensi === "png" ? "image/png" : "image/jpeg");
      const pathSimpan = `ktp/ktp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ekstensi}`;

      setKtpPreviewUri(aset.uri);
      setKtpNamaFile(aset.fileName || `KTP.${ekstensi}`);
      setMengunggahKtp(true);
      setPesan("");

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
        setPesan("File KTP dipilih (gagal unggah ke cloud: " + uploadError.message + ").");
        return;
      }

      const { data: urlData } = supabase.storage
        .from("foto-nawarin")
        .getPublicUrl(pathSimpan);

      setKtpUrlTersimpan(urlData.publicUrl);
      setPesan("Foto KTP berhasil diunggah.");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Kesalahan saat memilih KTP: " + msg);
    } finally {
      setMengunggahKtp(false);
    }
  };

  // Masuk / Daftar via Google: langsung tanpa perlu isi KTP
  const tanganiGoogle = async () => {
    try {
      setMemprosesGoogle(true);
      setPesan("");

      const redirectTo =
        Platform.OS === "web" && typeof window !== "undefined"
          ? window.location.origin
          : Linking.createURL("/");

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (error) {
        setPesan("Gagal masuk dengan Google: " + error.message);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Terjadi kesalahan Google Login: " + msg);
    } finally {
      setMemprosesGoogle(false);
    }
  };

  const tanganiSubmitEmail = async () => {
    const emailBersih = email.trim().toLowerCase();
    if (!emailBersih || !password) {
      setPesan("Alamat email dan password wajib diisi.");
      return;
    }

    if (modeDaftar) {
      if (!nik.trim() || !namaLengkap.trim()) {
        setPesan("NIK dan Nama Lengkap wajib diisi.");
        return;
      }
      if (!noHp.trim() || !alamatKtp.trim()) {
        setPesan("No. Handphone dan Alamat sesuai KTP wajib diisi.");
        return;
      }
      if (!provinsi.trim() || !kotaKabupaten.trim() || !kecamatan.trim() || !kelurahanDesa.trim()) {
        setPesan("Provinsi, Kota/Kabupaten, Kecamatan, dan Kelurahan/Desa wajib diisi.");
        return;
      }
      if (!ktpPreviewUri && !ktpUrlTersimpan) {
        setPesan("Silakan unggah foto KTP terlebih dahulu (atau lanjutkan dengan Google tanpa KTP).");
        return;
      }
      if (password.length < 8) {
        setPesan("Password minimal 8 karakter.");
        return;
      }
      if (password !== konfirmasiPassword) {
        setPesan("Konfirmasi password tidak cocok.");
        return;
      }
      if (!setujuSyarat) {
        setPesan("Centang persetujuan syarat dan ketentuan terlebih dahulu.");
        return;
      }
    }

    try {
      setMemproses(true);
      setPesan("");

      if (modeDaftar) {
        const { data, error } = await supabase.auth.signUp({
          email: emailBersih,
          password,
          options: {
            data: {
              nama: namaLengkap.trim(),
              nama_lengkap: namaLengkap.trim(),
              kewarganegaraan,
              nik: nik.trim(),
              jenis_kelamin: jenisKelamin,
              tempat_lahir: tempatLahir.trim(),
              tanggal_lahir: tanggalLahir.trim(),
              jenis_pekerjaan: jenisPekerjaan,
              no_hp: "+62" + noHp.replace(/^0+/, "").trim(),
              alamat_ktp: alamatKtp.trim(),
              provinsi: provinsi.trim(),
              kota_kabupaten: kotaKabupaten.trim(),
              kecamatan: kecamatan.trim(),
              kelurahan_desa: kelurahanDesa.trim(),
              kantor_pemeriksa_ktp: kantorPemeriksa.trim(),
              ktp_url: ktpUrlTersimpan || ktpNamaFile,
            },
          },
        });

        if (error) {
          setPesan("Pendaftaran gagal: " + error.message);
          return;
        }

        if (data.session && data.user) {
          onMasukBerhasil?.(data.user);
        } else {
          setPesan("Pendaftaran berhasil! Cek email kamu untuk verifikasi atau silakan masuk.");
          setModeDaftar(false);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailBersih,
          password,
        });

        if (error) {
          setPesan("Login gagal: " + error.message);
          return;
        }

        if (data.user) {
          onMasukBerhasil?.(data.user);
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPesan("Terjadi kesalahan: " + msg);
    } finally {
      setMemproses(false);
    }
  };

  return (
    <SafeAreaView style={s.aman}>
      <ScrollView
        style={s.wadah}
        contentContainerStyle={[s.kontenScroll, layarLebar && { maxWidth: 860 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.kartu}>
          {onBatal ? (
            <Pressable style={s.tombolKembali} onPress={onBatal}>
              <Text style={s.teksKembali}>← Kembali</Text>
            </Pressable>
          ) : null}

          <Text style={s.judulForm}>
            {modeDaftar ? "Registrasi Akun Baru" : "Masuk ke Nawarin.com"}
          </Text>
          <Text style={s.subJudul}>
            {modeDaftar
              ? "Daftar cepat lewat Google tanpa KTP, atau lengkapi formulir identitas di bawah."
              : "Masuk cepat lewat akun Google maupun email terdaftar."}
          </Text>

          <View style={s.tabWadah}>
            <Pressable
              style={[s.tabItem, !modeDaftar && s.tabAktif]}
              onPress={() => {
                setModeDaftar(false);
                setPesan("");
              }}
            >
              <Text style={[s.teksTab, !modeDaftar && s.teksTabAktif]}>Masuk</Text>
            </Pressable>
            <Pressable
              style={[s.tabItem, modeDaftar && s.tabAktif]}
              onPress={() => {
                setModeDaftar(true);
                setPesan("");
              }}
            >
              <Text style={[s.teksTab, modeDaftar && s.teksTabAktif]}>Daftar Akun</Text>
            </Pressable>
          </View>

          <Pressable
            style={[s.tombolGoogle, memprosesGoogle && { opacity: 0.65 }]}
            onPress={tanganiGoogle}
            disabled={memprosesGoogle}
          >
            <LogoGoogleMulti />
            <View style={{ flex: 1 }}>
              <Text style={s.teksGoogle}>
                {memprosesGoogle ? "Menghubungkan ke Google..." : "Lanjutkan dengan Google"}
              </Text>
</View>
          </Pressable>

          <View style={s.pemisah}>
            <View style={s.garis} />
            <Text style={s.teksPemisah}>atau gunakan email</Text>
            <View style={s.garis} />
          </View>

          {pesan ? (
            <View style={s.kotakPesan}>
              <Text style={s.teksPesan}>{pesan}</Text>
            </View>
          ) : null}

          {modeDaftar ? (
            <>
              <Text style={s.judulSeksi}>Data Pribadi</Text>

              <Text style={s.label}>Kewarganegaraan</Text>
              <View style={s.barisRadio}>
                {(["WNI", "WNA"] as const).map((opsi) => {
                  const aktif = kewarganegaraan === opsi;
                  return (
                    <Pressable
                      key={opsi}
                      style={s.itemRadio}
                      onPress={() => setKewarganegaraan(opsi)}
                    >
                      <View style={[s.lingkaranRadio, aktif && s.lingkaranRadioAktif]}>
                        {aktif ? <View style={s.titikRadio} /> : null}
                      </View>
                      <Text style={s.teksRadio}>
                        {opsi === "WNI"
                          ? "WNI (Warga Negara Indonesia)"
                          : "WNA (Warga Negara Asing)"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={s.label}>NIK</Text>
              <TextInput
                style={s.input}
                keyboardType="numeric"
                maxLength={16}
                placeholder="16 digit Nomor Induk Kependudukan"
                value={nik}
                onChangeText={(t) => setNik(t.replace(/\D/g, ""))}
              />

              <Text style={s.label}>Nama Lengkap</Text>
              <TextInput
                style={s.input}
                placeholder="Sesuai KTP (contoh: Aljir Riski)"
                value={namaLengkap}
                onChangeText={setNamaLengkap}
              />

              <Text style={s.label}>Jenis Kelamin</Text>
              <View style={s.barisRadio}>
                {(["Laki - Laki", "Perempuan"] as const).map((jk) => {
                  const aktif = jenisKelamin === jk;
                  return (
                    <Pressable
                      key={jk}
                      style={s.itemRadio}
                      onPress={() => setJenisKelamin(jk)}
                    >
                      <View style={[s.lingkaranRadio, aktif && s.lingkaranRadioAktif]}>
                        {aktif ? <View style={s.titikRadio} /> : null}
                      </View>
                      <Text style={s.teksRadio}>{jk}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={layarLebar ? s.barisDuaKolom : undefined}>
                <View style={layarLebar ? { flex: 1 } : undefined}>
                  <Text style={s.label}>Tempat Lahir</Text>
                  <TextInput
                    style={s.input}
                    placeholder="Kota/Kabupaten tempat lahir"
                    value={tempatLahir}
                    onChangeText={setTempatLahir}
                  />
                </View>
                <View style={layarLebar ? { flex: 1 } : undefined}>
                  <Text style={s.label}>Tanggal Lahir</Text>
                  <TextInput
                    style={s.input}
                    placeholder="DD-MM-YYYY (contoh: 06-06-2006)"
                    value={tanggalLahir}
                    onChangeText={setTanggalLahir}
                  />
                </View>
              </View>

              <Text style={s.label}>Jenis Pekerjaan</Text>
              <View style={s.barisChip}>
                {PILIHAN_PEKERJAAN.map((pek) => {
                  const aktif = jenisPekerjaan === pek;
                  return (
                    <Pressable
                      key={pek}
                      style={[s.chip, aktif && s.chipAktif]}
                      onPress={() => setJenisPekerjaan(pek)}
                    >
                      <Text style={[s.teksChip, aktif && s.teksChipAktif]}>{pek}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[s.label, { marginTop: 10 }]}>No. Handphone</Text>
              <View style={s.barisHp}>
                <View style={s.kodeNegara}>
                  <Text style={s.teksKodeNegara}>+62 INDONESIA</Text>
                </View>
                <TextInput
                  style={[s.input, { flex: 1, marginBottom: 0 }]}
                  keyboardType="phone-pad"
                  placeholder="812xxxxxxxx"
                  value={noHp}
                  onChangeText={(t) => setNoHp(t.replace(/\D/g, ""))}
                />
              </View>
              <Text style={s.catatanKecil}>
                Pastikan nomor handphone aktif, tidak perlu memasukkan kode negara kembali. Contoh: 812****
              </Text>

              <Text style={s.label}>Alamat Sesuai KTP</Text>
              <TextInput
                style={[s.input, { minHeight: 68, textAlignVertical: "top" }]}
                multiline
                placeholder="Nama jalan, nomor rumah, RT/RW"
                value={alamatKtp}
                onChangeText={setAlamatKtp}
              />

              <View style={layarLebar ? s.barisDuaKolom : undefined}>
                <View style={layarLebar ? { flex: 1 } : undefined}>
                  <Text style={s.label}>Provinsi</Text>
                  <TextInput
                    style={s.input}
                    placeholder="Contoh: Aceh"
                    value={provinsi}
                    onChangeText={setProvinsi}
                  />
                </View>
                <View style={layarLebar ? { flex: 1 } : undefined}>
                  <Text style={s.label}>Kota / Kabupaten</Text>
                  <TextInput
                    style={s.input}
                    placeholder="Contoh: Kota Banda Aceh"
                    value={kotaKabupaten}
                    onChangeText={setKotaKabupaten}
                  />
                </View>
              </View>

              <View style={layarLebar ? s.barisDuaKolom : undefined}>
                <View style={layarLebar ? { flex: 1 } : undefined}>
                  <Text style={s.label}>Kecamatan</Text>
                  <TextInput
                    style={s.input}
                    placeholder="Nama kecamatan"
                    value={kecamatan}
                    onChangeText={setKecamatan}
                  />
                </View>
                <View style={layarLebar ? { flex: 1 } : undefined}>
                  <Text style={s.label}>Kelurahan / Desa</Text>
                  <TextInput
                    style={s.input}
                    placeholder="Nama kelurahan atau desa"
                    value={kelurahanDesa}
                    onChangeText={setKelurahanDesa}
                  />
                </View>
              </View>

              <Text style={s.label}>Kantor Pemeriksa KTP</Text>
              <TextInput
                style={s.input}
                placeholder="Contoh: Kantor Pelayanan Banda Aceh"
                value={kantorPemeriksa}
                onChangeText={setKantorPemeriksa}
              />

              <Text style={[s.judulSeksi, { marginTop: 8 }]}>Kelengkapan Dokumen</Text>
              <Text style={s.label}>File KTP</Text>
              <View style={s.kotakKtp}>
                {ktpPreviewUri ? (
                  <Image
                    source={{ uri: ktpPreviewUri }}
                    style={s.gambarKtp}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={s.kotakKosongKtp}>
                    <Text style={s.teksKosongKtp}>File Belum Tersedia</Text>
                  </View>
                )}

                <Pressable
                  style={[s.tombolUnggahKtp, mengunggahKtp && { opacity: 0.65 }]}
                  onPress={pilihDanUnggahKtp}
                  disabled={mengunggahKtp}
                >
                  <Text style={s.teksUnggahKtp}>
                    {mengunggahKtp
                      ? "MENGUNGGAH KTP..."
                      : ktpPreviewUri
                      ? "GANTI FILE KTP"
                      : "UNGGAH KTP"}
                  </Text>
                </Pressable>
              </View>
              <Text style={s.catatanKecil}>
                {ktpNamaFile
                  ? `File terpilih: ${ktpNamaFile}`
                  : "Ukuran file maksimal 2,5 MB. Tipe file .png, .jpg, .jpeg"}
              </Text>

              <Text style={[s.judulSeksi, { marginTop: 8 }]}>Data Akun</Text>
            </>
          ) : null}

          <Text style={s.label}>Alamat Email</Text>
          <TextInput
            style={s.input}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="nama@email.com"
            value={email}
            onChangeText={setEmail}
          />
          {modeDaftar ? (
            <Text style={s.catatanKecil}>
              Pastikan email yang dimasukkan sudah benar dan aktif untuk aktivasi akun.
            </Text>
          ) : null}

          <Text style={s.label}>Password</Text>
          <View style={s.barisPassword}>
            <TextInput
              style={[s.input, { flex: 1, marginBottom: 0 }]}
              secureTextEntry={!lihatPassword}
              placeholder={modeDaftar ? "Minimal 8 karakter" : "Masukkan password"}
              value={password}
              onChangeText={setPassword}
            />
            <Pressable
              style={s.tombolLihat}
              onPress={() => setLihatPassword((prev) => !prev)}
            >
              <IkonMataGaris terlihat={lihatPassword} />
            </Pressable>
          </View>

          {modeDaftar ? (
            <>
              <Text style={[s.label, { marginTop: 10 }]}>Konfirmasi Password</Text>
              <View style={s.barisPassword}>
                <TextInput
                  style={[s.input, { flex: 1, marginBottom: 0 }]}
                  secureTextEntry={!lihatKonfirmasi}
                  placeholder="Ulangi penulisan konfirmasi password"
                  value={konfirmasiPassword}
                  onChangeText={setKonfirmasiPassword}
                />
                <Pressable
                  style={s.tombolLihat}
                  onPress={() => setLihatKonfirmasi((prev) => !prev)}
                >
                  <IkonMataGaris terlihat={lihatKonfirmasi} />
                </Pressable>
              </View>

              <Pressable
                style={s.barisCheckbox}
                onPress={() => setSetujuSyarat((prev) => !prev)}
              >
                <View style={[s.kotakCek, setujuSyarat && s.kotakCekAktif]}>
                  {setujuSyarat ? <Text style={s.tandaCek}>✓</Text> : null}
                </View>
                <Text style={s.teksCheckbox}>
                  Saya telah membaca, memahami dan menyetujui{" "}
                  <Text style={s.tautan}>syarat dan ketentuan</Text>
                </Text>
              </Pressable>
            </>
          ) : null}

          <Pressable
            style={[s.tombolSubmit, memproses && { opacity: 0.65 }]}
            onPress={tanganiSubmitEmail}
            disabled={memproses}
          >
            <Text style={s.teksSubmit}>
              {memproses
                ? "Memproses..."
                : modeDaftar
                ? "Daftar & Buat Akun"
                : "Masuk Sekarang"}
            </Text>
          </Pressable>

          <Pressable
            style={s.barisBawah}
            onPress={() => {
              setModeDaftar((prev) => !prev);
              setPesan("");
            }}
          >
            <Text style={s.teksBawah}>
              {modeDaftar ? "Sudah punya akun? " : "Belum punya akun? "}
              <Text style={s.tautan}>
                {modeDaftar ? "Masuk di sini" : "Daftar di sini"}
              </Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  aman: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  wadah: {
    flex: 1,
  },
  kontenScroll: {
    padding: 16,
    paddingBottom: 40,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  kartu: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  tombolKembali: {
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
    marginBottom: 12,
  },
  teksKembali: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },
  judulForm: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0f172a",
  },
  subJudul: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 4,
    marginBottom: 14,
    lineHeight: 19,
  },
  tabWadah: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
  },
  tabAktif: {
    backgroundColor: "#ffffff",
  },
  teksTab: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748b",
  },
  teksTabAktif: {
    color: "#ea580c",
  },
  tombolGoogle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
  },
teksGoogle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
pemisah: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 14,
  },
  garis: {
    flex: 1,
    height: 1,
    backgroundColor: "#e2e8f0",
  },
  teksPemisah: {
    fontSize: 12,
    color: "#64748b",
  },
  kotakPesan: {
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  teksPesan: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9a3412",
  },
  judulSeksi: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0284c7",
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 5,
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
  barisRadio: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 12,
  },
  itemRadio: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  lingkaranRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: "#94a3b8",
    alignItems: "center",
    justifyContent: "center",
  },
  lingkaranRadioAktif: {
    borderColor: "#ea580c",
  },
  titikRadio: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#ea580c",
  },
  teksRadio: {
    fontSize: 13,
    color: "#1e293b",
  },
  barisDuaKolom: {
    flexDirection: "row",
    gap: 10,
  },
  barisChip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  chipAktif: {
    backgroundColor: "#fff7ed",
    borderColor: "#ea580c",
  },
  teksChip: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  teksChipAktif: {
    color: "#c2410c",
  },
  barisHp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  kodeNegara: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 11,
    backgroundColor: "#f8fafc",
  },
  teksKodeNegara: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  catatanKecil: {
    fontSize: 11,
    color: "#64748b",
    marginBottom: 10,
  },
  kotakKtp: {
    gap: 10,
    marginBottom: 4,
  },
  kotakKosongKtp: {
    height: 140,
    borderRadius: 10,
    backgroundColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  teksKosongKtp: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748b",
  },
  gambarKtp: {
    width: "100%",
    height: 165,
    borderRadius: 10,
    backgroundColor: "#e2e8f0",
  },
  tombolUnggahKtp: {
    borderWidth: 1.5,
    borderColor: "#0284c7",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    backgroundColor: "#ffffff",
  },
  teksUnggahKtp: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0284c7",
  },
  barisPassword: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tombolLihat: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#f8fafc",
  },
  teksLihat: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  barisCheckbox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  kotakCek: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#94a3b8",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  kotakCekAktif: {
    backgroundColor: "#ea580c",
    borderColor: "#ea580c",
  },
  tandaCek: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  teksCheckbox: {
    flex: 1,
    fontSize: 12,
    color: "#334155",
  },
  tombolSubmit: {
    backgroundColor: "#ea580c",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 16,
  },
  teksSubmit: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  barisBawah: {
    marginTop: 14,
    alignItems: "center",
  },
  teksBawah: {
    fontSize: 13,
    color: "#475569",
  },
  tautan: {
    color: "#ea580c",
    fontWeight: "700",
  },
});
