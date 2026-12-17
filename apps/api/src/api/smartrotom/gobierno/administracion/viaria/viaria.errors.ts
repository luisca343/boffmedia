import { HttpStatus } from '@nestjs/common';
import { AppException } from '@/common/exceptions/app.exception';

// Stable error codes of the red viaria API. The web translates `errorCode`, never the message.
export const VIARIA_ERRORS = {
  REVISION_CONFLICT: 'REVISION_CONFLICT',
  VIA_CODE_TAKEN: 'VIA_CODE_TAKEN',
  INCIDENT_ALREADY_OPEN: 'INCIDENT_ALREADY_OPEN',
  WORK_ALREADY_ACTIVE: 'WORK_ALREADY_ACTIVE',
  ISSUE_HAS_ACTIVE_WORK: 'ISSUE_HAS_ACTIVE_WORK',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
} as const;

export function revisionConflict(): AppException {
  return new AppException(
    VIARIA_ERRORS.REVISION_CONFLICT,
    'El registro cambió desde que se leyó. Recárgalo y revisa los cambios antes de guardar.',
    HttpStatus.CONFLICT,
  );
}

export function viaCodeTaken(code: string): AppException {
  return new AppException(
    VIARIA_ERRORS.VIA_CODE_TAKEN,
    `El código de vía "${code}" ya existe en la red.`,
    HttpStatus.CONFLICT,
  );
}

export function invalidTransition(from: string, action: string): AppException {
  return new AppException(
    VIARIA_ERRORS.INVALID_TRANSITION,
    `La acción "${action}" no es válida desde el estado "${from}".`,
    HttpStatus.CONFLICT,
  );
}

export function incidentAlreadyOpen(existingId: number): AppException {
  return new AppException(
    VIARIA_ERRORS.INCIDENT_ALREADY_OPEN,
    `Ya hay un parte abierto (#${existingId}) para esta anomalía del activo.`,
    HttpStatus.CONFLICT,
  );
}

export function workAlreadyActive(incidentId: number): AppException {
  return new AppException(
    VIARIA_ERRORS.WORK_ALREADY_ACTIVE,
    `La incidencia #${incidentId} ya tiene una obra activa.`,
    HttpStatus.CONFLICT,
  );
}

export function issueHasActiveWork(incidentId: number): AppException {
  return new AppException(
    VIARIA_ERRORS.ISSUE_HAS_ACTIVE_WORK,
    `La incidencia #${incidentId} tiene una obra programada, en curso o en pausa. Cierra la obra antes de resolverla.`,
    HttpStatus.CONFLICT,
  );
}
