const tables = [
  ['meters', 'id,name,category,unit,physical_unit,scaling,color,notes,currency,calculation_mode,archived_at,created_at,updated_at'],
  ['readings', 'id,meter_id,recorded_at,value,notes,color,created_at,updated_at'],
  ['meter_tariffs', 'meter_id,unit_price,fixed_cost,fixed_period'],
  ['ecas_sources', 'id,original,imported_at'],
  ['ecas_meters', 'source_id,old_id,new_id'],
  ['preferences', 'key,value'],
] as const;

export const restoreSql = [
  ...[...tables].reverse().map(([table]) => `DELETE FROM main.${table}`),
  ...tables.map(([table, columns]) =>
    `INSERT INTO main.${table}(${columns}) SELECT ${columns} FROM incoming.${table}`),
].join(';\n') + ';';

export const backupTableNames = tables.map(([name]) => name);
