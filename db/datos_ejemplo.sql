-- =====================================================================
-- Datos de ejemplo para probar AddyShop: un catálogo pequeño con las
-- fotos que ya están en frontend/public/imagenes/catalogo.
-- No crea usuarios ni pedidos (ver README: cómo crear el administrador).
-- Cargar DESPUÉS de db/esquema.sql. Se puede ejecutar una sola vez.
-- =====================================================================
BEGIN;

DO $$
DECLARE
    p   RECORD;
    pid INT;
    t   TEXT;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('Set beige',        'Conjunto',  89000,  119000, 8, true,  'Imagenes/Catalogo/Set beige.jpeg',        'Conjunto de dos piezas en tela acanalada.',       ARRAY['S','M','L']),
            ('Set negro',        'Conjunto',  89000,  NULL,   6, true,  'Imagenes/Catalogo/Set negro.jpeg',        'Conjunto básico que combina con todo.',           ARRAY['XS','S','M','L']),
            ('Set blanco',       'Conjunto',  85000,  NULL,   5, false, 'Imagenes/Catalogo/Set blanco.jpeg',       'Fresco y ligero para clima cálido.',              ARRAY['S','M']),
            ('Set militar',      'Conjunto',  92000,  105000, 4, false, 'Imagenes/Catalogo/Set militar.jpeg',      'Tono verde militar, ajuste a la cintura.',        ARRAY['S','M','L','XL']),
            ('Enterizo rosado',  'Conjunto',  99000,  NULL,   3, true,  'Imagenes/Catalogo/Enteriso rosado.jpeg',  'Enterizo de una pieza con escote cuadrado.',      ARRAY['S','M','L']),
            ('Vestido largo',    'Vestidos',  115000, 140000, 2, false, 'Imagenes/Catalogo/Vestidos largo.jpeg',   'Vestido largo de tela fluida.',                   ARRAY['M','L']),
            ('Conjunto braga',   'Conjunto',  79000,  NULL,   0, false, 'Imagenes/Catalogo/Conjunto braga.jpeg',   'Agotado: sirve para ver cómo se muestra sin stock.', ARRAY['S','M'])
        ) AS v(nombre, categoria, precio, precio_anterior, stock, destacado, imagen, descripcion, tallas)
    LOOP
        INSERT INTO productos (nombre, categoria, precio, precio_anterior, stock, destacado, estado, imagen, descripcion, nota_ajuste)
        VALUES (p.nombre, p.categoria, p.precio, p.precio_anterior, p.stock, p.destacado, 'activo', p.imagen, p.descripcion,
                'La modelo usa talla S.')
        RETURNING id INTO pid;

        FOREACH t IN ARRAY p.tallas LOOP
            INSERT INTO producto_tallas (producto_id, talla) VALUES (pid, t);
        END LOOP;

        -- Guía de medidas (cm) para que se vea "¿Cuál es mi talla?".
        INSERT INTO producto_medidas (producto_id, talla, busto, cintura, cadera, largo)
        SELECT pid, m.talla, m.busto, m.cintura, m.cadera, m.largo
          FROM (VALUES ('XS', 80, 60, 86, 95), ('S', 84, 64, 90, 96), ('M', 88, 68, 94, 97),
                       ('L', 94, 74, 100, 98), ('XL', 100, 80, 106, 99)) AS m(talla, busto, cintura, cadera, largo)
         WHERE m.talla = ANY (p.tallas);
    END LOOP;
END $$;

COMMIT;
