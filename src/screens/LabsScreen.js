import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { labApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LabsScreen() {
  const { user } = useAuth();
  const [laboratorio, setLaboratorio] = useState('');
  const [laboratorios, setLaboratorios] = useState([]);
  const [estatus, setEstatus] = useState('');
  const [computers, setComputers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ numeroInventario: '', especificaciones: '' });
  const [materia, setMateria] = useState('');
  const [horasUso, setHorasUso] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const nextComputers = await labApi.computers();
      const nextLaboratorios = [...new Set(nextComputers.map((computer) => computer.laboratorio).filter(Boolean))]
        .sort((first, second) => first.localeCompare(second, 'es'));
      setComputers(nextComputers);
      setLaboratorios(nextLaboratorios);
      setLaboratorio((current) => nextLaboratorios.includes(current) ? current : '');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filteredComputers = computers.filter((computer) =>
    (!laboratorio || computer.laboratorio === laboratorio) &&
    (!estatus || computer.estatus === estatus)
  );

  const choose = (computer) => {
    if (computer.estatus !== 'DISPONIBLE') return;
    setSelected(computer);
    setMateria('');
    setHorasUso('');
  };

  const assign = async () => {
    const normalizedHours = horasUso.replace(',', '.').trim();
    const hours = Number(normalizedHours);
    if (!materia.trim() || !Number.isFinite(hours) || hours <= 0) {
      Alert.alert('Datos incompletos', 'Capture materia y horas positivas.');
      return;
    }
    setLoading(true);
    try {
      await labApi.createAssignment({ computerId: selected.id, userId: user.id, materia: materia.trim(), horasUso: hours });
      setSelected(null);
      Alert.alert('Asignación exitosa', 'La computadora quedó asignada.');
      await load();
    } catch (error) {
      Alert.alert('No se pudo asignar', error.message);
    } finally {
      setLoading(false);
    }
  };

  const editComputer = (computer) => {
    setEditing(computer);
    setEditForm({
      numeroInventario: computer.numeroInventario,
      especificaciones: computer.especificaciones,
    });
  };

  const saveComputer = async () => {
    const numeroInventario = editForm.numeroInventario.trim();
    const especificaciones = editForm.especificaciones.trim();
    if (!numeroInventario || !especificaciones) {
      Alert.alert('Datos incompletos', 'El nombre y las especificaciones son obligatorios.');
      return;
    }
    setLoading(true);
    try {
      await labApi.updateComputer(editing.id, { numeroInventario, especificaciones });
      setEditing(null);
      Alert.alert('Actualizada', 'Computadora actualizada correctamente.');
      await load();
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const applyComputerStatus = async (computer, estatus) => {
    setLoading(true);
    try {
      await labApi.updateComputer(computer.id, { estatus });
      Alert.alert('Estado actualizado', estatus === 'DISPONIBLE' ? 'La computadora quedó disponible.' : 'La computadora pasó a mantenimiento.');
      await load();
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const changeComputerStatus = (computer) => {
    const estatus = computer.estatus === 'DISPONIBLE' ? 'MANTENIMIENTO' : 'DISPONIBLE';
    if (computer.estatus === 'OCUPADA') {
      Alert.alert(
        'Liberar computadora',
        `Se cerrará la asignación activa de ${computer.numeroInventario}.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Liberar', onPress: () => applyComputerStatus(computer, estatus) },
        ]
      );
      return;
    }
    applyComputerStatus(computer, estatus);
  };

  return (
    <View style={styles.page}>
      <Text style={styles.eyebrow}>Inventario disponible</Text>
      <Text style={styles.title}>Laboratorios</Text>
      <View style={styles.selectorBlock}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabsContent}>
        <Pressable style={[styles.tab, laboratorio === '' && styles.tabActive]} onPress={() => setLaboratorio('')}>
          <Text style={[styles.tabText, laboratorio === '' && styles.tabTextActive]}>Todos</Text>
        </Pressable>
        {laboratorios.map((item) => {
          const [code, name] = item.split(' - ');
          return (
            <Pressable key={item} style={[styles.tab, laboratorio === item && styles.tabActive]} onPress={() => setLaboratorio(item)}>
              <Text numberOfLines={1} style={[styles.tabCode, laboratorio === item && styles.tabTextActive]}>{code}</Text>
              <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.tabText, laboratorio === item && styles.tabTextActive]}>{name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusFilters} contentContainerStyle={styles.statusContent}>
        {[['', 'Todos'], ['DISPONIBLE', 'Disponible'], ['OCUPADA', 'Ocupada'], ['MANTENIMIENTO', 'Mantenimiento']].map(([value, label]) => (
          <Pressable key={value || 'todos'} style={[styles.statusChip, estatus === value && styles.statusChipActive]} onPress={() => setEstatus(value)}>
            <Text style={[styles.statusChipText, estatus === value && styles.statusChipTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      </View>
      <View style={styles.listArea}>
      {loading ? <ActivityIndicator size="large" color="#DC2626" style={{ marginTop: 30 }} /> : (
        filteredComputers.length === 0 ? (
          <Text style={styles.emptyState}>No hay computadoras para los filtros seleccionados.</Text>
        ) : (
          <FlatList
            data={filteredComputers}
            keyExtractor={(item) => String(item.id)}
            numColumns={2}
            columnWrapperStyle={{ gap: 10 }}
            style={styles.computerList}
            contentContainerStyle={{ gap: 10, paddingTop: 14, paddingBottom: 16 }}
            renderItem={({ item }) => {
              const content = (
                <>
                  <Text style={styles.inventory}>{item.numeroInventario}</Text>
                  <Text style={styles.specs}>{item.especificaciones}</Text>
                  <Text style={styles.status}>{item.estatus}</Text>
                </>
              );
              return user?.rol === 'ADMIN' ? (
                <View style={[styles.card, styles[item.estatus.toLowerCase()], styles.adminCard]}>
                  {content}
                  <View style={styles.adminActions}>
                    <Pressable style={styles.smallButton} onPress={() => editComputer(item)}><Text style={styles.smallButtonText}>Editar</Text></Pressable>
                    <Pressable style={styles.smallButton} onPress={() => changeComputerStatus(item)}>
                      <Text style={styles.smallButtonText}>{item.estatus === 'DISPONIBLE' ? 'Mantenimiento' : item.estatus === 'OCUPADA' ? 'Liberar' : 'Disponible'}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable style={[styles.card, styles[item.estatus.toLowerCase()]]} onPress={() => choose(item)} disabled={item.estatus !== 'DISPONIBLE'}>
                  {content}
                </Pressable>
              );
            }}
          />
        )
      )}
      </View>
      <Modal visible={Boolean(selected)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{selected?.numeroInventario}</Text>
            <Text style={styles.modalInfo}>Laboratorio: {selected?.laboratorio}</Text>
            <TextInput style={styles.input} placeholder="Materia" value={materia} onChangeText={setMateria} />
            <TextInput style={styles.input} placeholder="Horas de uso" keyboardType="decimal-pad" inputMode="decimal" value={horasUso} onChangeText={(value) => setHorasUso(value.replace(/[^0-9,.]/g, ''))} />
            <Pressable style={styles.primary} onPress={assign} disabled={loading}><Text style={styles.primaryText}>{loading ? 'Procesando...' : 'Confirmar asignación'}</Text></Pressable>
            <Pressable style={styles.cancel} onPress={() => setSelected(null)}><Text style={styles.cancelText}>Cancelar</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={Boolean(editing)} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Editar computadora</Text>
            <TextInput
              style={styles.input}
              placeholder="Nombre o número de inventario"
              value={editForm.numeroInventario}
              onChangeText={(numeroInventario) => setEditForm((current) => ({ ...current, numeroInventario }))}
            />
            <TextInput
              style={[styles.input, styles.specsInput]}
              placeholder="Especificaciones"
              multiline
              value={editForm.especificaciones}
              onChangeText={(especificaciones) => setEditForm((current) => ({ ...current, especificaciones }))}
            />
            <Pressable style={styles.primary} onPress={saveComputer} disabled={loading}><Text style={styles.primaryText}>{loading ? 'Guardando...' : 'Guardar cambios'}</Text></Pressable>
            <Pressable style={styles.cancel} onPress={() => setEditing(null)}><Text style={styles.cancelText}>Cancelar</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F7FA', padding: 16 },
  eyebrow: { color: '#64748B', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 12 },
  selectorBlock: { height: 100, flexShrink: 0 },
  tabs: { height: 54, flexGrow: 0 },
  tabsContent: { flexDirection: 'row', gap: 6, height: 54, alignItems: 'center' },
  statusContent: { flexDirection: 'row', gap: 6, height: 34, alignItems: 'center' },
  statusFilters: { height: 34, marginTop: 12, flexGrow: 0, overflow: 'hidden', zIndex: 10, elevation: 10 },
  listArea: { flex: 1, minHeight: 0, marginTop: 16, zIndex: 1, elevation: 1 },
  computerList: { flex: 1 },
  statusChip: { height: 34, borderRadius: 17, backgroundColor: '#E8EDF4', paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  statusChipActive: { backgroundColor: '#1F2937' },
  statusChipText: { color: '#475569', fontWeight: '700', fontSize: 12 },
  statusChipTextActive: { color: '#fff' },
  tab: { width: 190, height: 54, borderRadius: 8, backgroundColor: '#E8EDF4', paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', alignItems: 'center' },
  emptyState: { color: '#64748B', textAlign: 'center', marginTop: 30 },
  tabActive: { backgroundColor: '#DC2626' },
  tabCode: { color: '#475569', fontWeight: '800', fontSize: 12, marginBottom: 2 },
  tabText: { color: '#475569', fontWeight: '700', fontSize: 11, width: '100%', textAlign: 'center' }, tabTextActive: { color: '#fff' },
  card: { flex: 1, minHeight: 145, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderTopWidth: 4, borderColor: '#D8E0EA', padding: 12, marginBottom: 10 },
  adminCard: { justifyContent: 'space-between' },
  disponible: { borderTopColor: '#16A34A' }, ocupada: { borderTopColor: '#DC2626' }, mantenimiento: { borderTopColor: '#EAB308' },
  inventory: { fontWeight: '800', marginBottom: 8 }, specs: { color: '#64748B', flex: 1, fontSize: 12 }, status: { fontWeight: '800', fontSize: 11 },
  adminActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  smallButton: { backgroundColor: '#DBEAFE', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 7 },
  smallButtonText: { color: '#1D4ED8', fontWeight: '700', fontSize: 11 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,.5)', justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: '#fff', borderRadius: 12, padding: 20, gap: 10 },
  modalTitle: { fontSize: 20, fontWeight: '800' }, modalInfo: { color: '#64748B' },
  input: { borderWidth: 1, borderColor: '#D8E0EA', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11 },
  specsInput: { minHeight: 88, textAlignVertical: 'top' },
  primary: { backgroundColor: '#DC2626', borderRadius: 8, height: 48, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: '#fff', fontWeight: '800' },
  cancel: { height: 42, alignItems: 'center', justifyContent: 'center' }, cancelText: { color: '#64748B', fontWeight: '700' },
});
