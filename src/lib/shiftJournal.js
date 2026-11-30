import {createCommandJournal} from './commandJournal';
const journal=createCommandJournal('geofield-shifts-web-v1');
export const shiftScope=(org,user)=>JSON.stringify([org,user]);
export const shiftPending=journal.pending,reserveShiftCommand=journal.reserve,confirmShiftCommand=journal.confirm,archiveShiftCommand=journal.archive,archivedShiftCommands=journal.archives;
