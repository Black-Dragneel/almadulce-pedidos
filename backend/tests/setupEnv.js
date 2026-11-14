// Variables para las pruebas: base de datos de prueba separada y almacenamiento local.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
  || 'postgres://almadulce_app:dev_app_password_123@localhost:5432/almadulce_test';
process.env.JWT_SECRET = 'secreto_de_pruebas_con_mas_de_32_caracteres_0000';
process.env.STORAGE_DRIVER = 'local';
