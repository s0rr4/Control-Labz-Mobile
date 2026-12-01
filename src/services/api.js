import { httpRequest } from './httpClient';
import { DEMO_MODE, demoStore } from './demoStore';

const DEMO_AUTH = process.env.EXPO_PUBLIC_DEMO_AUTH === 'true';

function demoLogin(payload) {
  if (DEMO_AUTH && payload.email === 'admin' && payload.password === 'admin123') {
    return {
      token: 'demo-admin-token',
      user: { id: 1, nombre: 'Administrador Demo', rol: 'ADMIN' },
    };
  }
  return null;
}

function normalizeAssignmentId(assignment) {
  const id = Number(assignment.id ?? assignment.assignmentId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('La API devolvió una asignación sin un ID válido');
  }
  return { ...assignment, id };
}

export const authApi = {
  register: (payload) => httpRequest('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: async (payload) => {
    const demo = demoLogin(payload);
    if (demo) return demo;
    return httpRequest('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });
  },
  logout: () => httpRequest('/api/auth/logout', { method: 'POST' }),
  verify: () => httpRequest('/api/auth/verify'),
};

export const labApi = {
  computers: (laboratorio = '', estatus = '') => {
    if (DEMO_MODE) {
      return Promise.resolve(demoStore.computers.filter((computer) =>
        (!laboratorio || computer.laboratorio === laboratorio) &&
        (!estatus || computer.estatus === estatus)
      ));
    }
    const params = new URLSearchParams();
    if (laboratorio) params.set('laboratorio', laboratorio);
    if (estatus) params.set('estatus', estatus);
    const query = params.toString();
    return httpRequest(`/api/labs/computers${query ? `?${query}` : ''}`);
  },
  createAssignment: (payload) => {
    if (DEMO_MODE) {
      const computer = demoStore.computers.find((item) => item.id === payload.computerId);
      if (!computer || computer.estatus !== 'DISPONIBLE') return Promise.reject(new Error('La computadora no está disponible'));
      computer.estatus = 'OCUPADA';
      const id = Math.max(...demoStore.assignments.map((item) => item.id), 209) + 1;
      const assignment = { id, ...payload, inicio: new Date().toISOString(), estatus: 'ASIGNADA', reporteFalla: false, descripcionFalla: '' };
      demoStore.assignments.push(assignment);
      return Promise.resolve({ assignmentId: id, estatus: 'ASIGNADA', inicio: assignment.inicio });
    }
    return httpRequest('/api/labs/assignments', { method: 'POST', body: JSON.stringify(payload) });
  },
  assignments: async () => {
    const assignments = DEMO_MODE
      ? await Promise.resolve(demoStore.assignments.map((assignment) => ({
        ...assignment,
        computer: demoStore.computers.find((computer) => computer.id === assignment.computerId),
        user: demoStore.users.find((user) => user.id === assignment.userId),
      })))
      : await httpRequest('/api/labs/assignments');
    return assignments.map(normalizeAssignmentId);
  },
  release: (id, payload) => {
    const assignmentId = Number(id);
    if (!Number.isSafeInteger(assignmentId) || assignmentId <= 0) {
      return Promise.reject(new Error('No se puede liberar: la asignación no tiene un ID válido'));
    }
    if (DEMO_MODE) {
      const assignment = demoStore.assignments.find((item) => item.id === assignmentId);
      if (!assignment) return Promise.reject(new Error('Asignación no encontrada'));
      assignment.estatus = 'LIBERADA';
      assignment.reporteFalla = payload.reporteFalla;
      assignment.descripcionFalla = payload.descripcionFalla || '';
      const computer = demoStore.computers.find((item) => item.id === assignment.computerId);
      if (computer) computer.estatus = 'DISPONIBLE';
      return Promise.resolve({ assignmentId: assignment.id, estatus: 'LIBERADA' });
    }
    return httpRequest(`/api/labs/assignments/${assignmentId}/release`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  createComputer: (payload) => {
    if (DEMO_MODE) {
      const computer = { id: Math.max(...demoStore.computers.map((item) => item.id)) + 1, estatus: 'DISPONIBLE', ...payload };
      demoStore.computers.push(computer);
      return Promise.resolve(computer);
    }
    return httpRequest('/api/labs/computers', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateComputer: async (id, payload) => {
    if (DEMO_MODE) {
      const computer = demoStore.computers.find((item) => item.id === Number(id));
      if (!computer) return Promise.reject(new Error('Computadora no encontrada'));
      Object.assign(computer, payload);
      if (payload.estatus) {
        demoStore.assignments
          .filter((assignment) => assignment.computerId === computer.id && assignment.estatus === 'ASIGNADA')
          .forEach((assignment) => {
            assignment.estatus = 'LIBERADA';
            assignment.reporteFalla = false;
            assignment.descripcionFalla = '';
          });
      }
      return Promise.resolve(computer);
    }
    if (payload.estatus) {
      const activeAssignments = (await labApi.assignments())
        .filter((assignment) => Number(assignment.computerId) === Number(id) && assignment.estatus === 'ASIGNADA');
      for (const assignment of activeAssignments) {
        await labApi.release(assignment.id, { reporteFalla: false, descripcionFalla: '' });
      }
    }
    return httpRequest(`/api/labs/computers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  createEquipment: (payload) => DEMO_MODE
    ? Promise.resolve({ id: Date.now(), estatus: 'DISPONIBLE', ...payload })
    : httpRequest('/api/labs/equipment', { method: 'POST', body: JSON.stringify(payload) }),
};

export const userApi = {
  list: () => DEMO_MODE ? Promise.resolve(demoStore.users) : httpRequest('/api/users'),
  changeRole: (id, rol) => {
    if (DEMO_MODE) {
      const user = demoStore.users.find((item) => item.id === Number(id));
      if (user) user.rol = rol;
      return Promise.resolve(user);
    }
    return httpRequest(`/api/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ rol }) });
  },
};
