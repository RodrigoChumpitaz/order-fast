// Carga datos de prueba en una base local. Uso: npx tsx scripts/seed-demo.ts
// Se puede ejecutar varias veces: crea lo que falta y completa imágenes, rebajas y posiciones vacías, sin tocar lo ya editado.
import { readFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { env } from "../src/config/env";
import { connectDB } from "../src/config/db";
import { slugify } from "../src/shared/utils/slugify";
import { CategoryModel } from "../src/modules/categories/category.model";
import { ProductModel } from "../src/modules/products/product.model";
import { createImage } from "../src/modules/images/image.service";
import { TableModel } from "../src/modules/tables/table.model";
import { CouponTemplateModel } from "../src/modules/loyalty/couponTemplate.model";

interface DemoProduct {
  name: string;
  description: string;
  price: number;
  stock?: number;
  isAvailable?: boolean;
}

const MENU: Record<string, DemoProduct[]> = {
  Entradas: [
    { name: "Papa a la huancaína", description: "Papa amarilla con crema de ají amarillo y queso fresco", price: 12 },
    { name: "Causa limeña", description: "Rellena de pollo, palta y mayonesa", price: 14 },
    { name: "Tequeños de queso", description: "Seis unidades con guacamole", price: 15, stock: 20 },
  ],
  "Platos de fondo": [
    { name: "Lomo saltado", description: "Lomo fino, cebolla, tomate, papas fritas y arroz", price: 32 },
    { name: "Ají de gallina", description: "Con papa, arroz, huevo y aceituna", price: 24 },
    { name: "Arroz chaufa de pollo", description: "Salteado al wok con cebollita china", price: 22 },
    { name: "Ceviche de pescado", description: "Pesca del día, camote, choclo y cancha", price: 35, stock: 10 },
    { name: "Tallarines verdes con bistec", description: "Salsa de albahaca y espinaca", price: 28, isAvailable: false },
  ],
  Sándwiches: [
    {
      name: "Sándwich Misti",
      description: "Croissant dorado con relleno cremoso y lechuga fresca, acompañado de chips de papas nativas",
      price: 24,
    },
    {
      name: "Croissant mixto",
      description: "Croissant gratinado de jamón y queso fundido, con chips de camote y papas nativas",
      price: 20,
    },
  ],
  Bebidas: [
    {
      name: "Orange Espresso",
      description: "Espresso sobre jugo de naranja y mucho hielo: cítrico, intenso y refrescante",
      price: 14,
    },
    { name: "Cappuccino", description: "Espresso con leche cremosa y arte latte hecho a mano", price: 11 },
    { name: "Chicha morada", description: "Vaso de 500 ml", price: 7 },
    { name: "Limonada", description: "Limón recién exprimido con hierbabuena fresca y hielo", price: 10 },
    { name: "Gaseosa personal", description: "Botella de 500 ml", price: 5, stock: 48 },
    { name: "Agua mineral", description: "Con o sin gas, 625 ml", price: 4, stock: 48 },
  ],
  Postres: [
    {
      name: "Panna cotta de mango",
      description: "Suave y cremosa, con salsa de mango, fresas y arándanos frescos",
      price: 16,
    },
    {
      name: "Cheesecake de maracuyá",
      description: "Cheesecake cremoso bañado en maracuyá, con crumble crocante y frutos rojos",
      price: 17,
    },
    {
      name: "Cheesecake Bear 3D",
      description: "Osito de cheesecake en 3D con helado, fresas, crumble rojo y salsa de frutos rojos",
      price: 26,
    },
    { name: "Suspiro a la limeña", description: "Manjar blanco con merengue al oporto", price: 12 },
    { name: "Picarones", description: "Cuatro unidades con miel de chancaca", price: 13 },
    { name: "Torta de chocolate", description: "Porción individual con fudge", price: 11, stock: 0 },
  ],
};

// Productos propios, en el orden en que encabezan la carta. Sus fotos están en scripts/demo-images
const FEATURED = [
  { name: "Panna cotta de mango", file: "panna-cotta-mango.jpg" },
  { name: "Cheesecake de maracuyá", file: "cheesecake-maracuya.jpg" },
  { name: "Orange Espresso", file: "orange-espresso.jpg" },
  { name: "Limonada", file: "limonada.jpg" },
  { name: "Sándwich Misti", file: "sandwich-misti.jpg" },
  { name: "Cappuccino", file: "cappuccino.jpg" },
  { name: "Croissant mixto", file: "croissant-mixto.jpg" },
  { name: "Cheesecake Bear 3D", file: "cheesecake-bear-3d.jpg" },
];

// Fotos de muestra de Wikimedia Commons (CC0, CC BY y CC BY-SA). Son solo para desarrollo:
// antes de publicar hay que reemplazarlas por fotos propias o dar crédito a sus autores.
const COMMONS = "https://thumb.wikimedia.org/wikipedia/commons/thumb";
const IMAGES: Record<string, string> = {
  "Papa a la huancaína": `${COMMONS}/7/74/Papa_a_la_huancaina.jpg/500px-Papa_a_la_huancaina.jpg`,
  "Causa limeña": `${COMMONS}/1/17/Causa_lime%C3%B1a_2023.jpg/500px-Causa_lime%C3%B1a_2023.jpg`,
  "Tequeños de queso": `${COMMONS}/d/da/Teque%C3%B1os_fritos.jpg/500px-Teque%C3%B1os_fritos.jpg`,
  "Lomo saltado": `${COMMONS}/c/ca/Lomo-saltado-perudelights.jpg/500px-Lomo-saltado-perudelights.jpg`,
  "Ají de gallina": `${COMMONS}/e/e1/Aj%C3%AD_de_gallina.jpg/500px-Aj%C3%AD_de_gallina.jpg`,
  "Arroz chaufa de pollo": `${COMMONS}/6/68/Arroz_chaufa_simple.JPG/500px-Arroz_chaufa_simple.JPG`,
  "Ceviche de pescado": `${COMMONS}/6/68/Ceviche_peruano.jpg/500px-Ceviche_peruano.jpg`,
  "Tallarines verdes con bistec": `${COMMONS}/a/af/Tallarines_verdes.jpg/500px-Tallarines_verdes.jpg`,
  "Chicha morada": `${COMMONS}/f/fa/Chicha_Morada_2017.jpg/500px-Chicha_Morada_2017.jpg`,
  "Gaseosa personal": `${COMMONS}/1/10/Glass_cola.jpg/500px-Glass_cola.jpg`,
  "Suspiro a la limeña": `${COMMONS}/0/02/Suspiro_a_la_lime%C3%B1a_Madrid.jpg/500px-Suspiro_a_la_lime%C3%B1a_Madrid.jpg`,
  Picarones: `${COMMONS}/6/62/Picarones_%40_Raymi.jpg/500px-Picarones_%40_Raymi.jpg`,
  "Torta de chocolate": `${COMMONS}/e/ef/Piece_of_chocolate_cake_on_a_white_plate_decorated_with_chocolate_sauce.jpg/500px-Piece_of_chocolate_cake_on_a_white_plate_decorated_with_chocolate_sauce.jpg`,
};

const DISCOUNTS: Record<string, { compareAtPrice: number; isPromo: boolean }> = {
  "Lomo saltado": { compareAtPrice: 42, isPromo: true },
  "Arroz chaufa de pollo": { compareAtPrice: 29, isPromo: true },
  "Ají de gallina": { compareAtPrice: 30, isPromo: false },
  "Causa limeña": { compareAtPrice: 18, isPromo: false },
};

const TABLE_CAPACITIES = [2, 2, 4, 4, 4, 4, 6, 8];

const REWARDS = [
  { name: "10% de descuento", pointsCost: 50, discountType: "PERCENTAGE", discountValue: 10 },
  { name: "S/ 15 de descuento", pointsCost: 120, discountType: "FIXED_AMOUNT", discountValue: 15 },
];

async function main() {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(env.MONGODB_URI)) {
    throw new Error("Este script solo se ejecuta contra una base de datos local (localhost).");
  }
  await connectDB();

  for (const [index, [name, products]] of Object.entries(MENU).entries()) {
    const slug = slugify(name);
    const category = await CategoryModel.findOneAndUpdate(
      { slug },
      { $setOnInsert: { name, order: index + 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    for (const { name: productName, ...fields } of products) {
      await ProductModel.updateOne(
        { name: productName },
        { $setOnInsert: { ...fields, category: category._id } },
        { upsert: true, setDefaultsOnInsert: true },
      );
    }
  }

  for (const [name, imageUrl] of Object.entries(IMAGES)) {
    await ProductModel.updateOne({ name, imageUrl: "" }, { $set: { imageUrl } });
  }
  for (const [index, { name, file }] of FEATURED.entries()) {
    await ProductModel.updateOne({ name, order: null }, { $set: { order: index + 1 } });
    if (await ProductModel.exists({ name, imageUrl: "" })) {
      const { url } = await createImage(await readFile(path.join(__dirname, "demo-images", file)));
      await ProductModel.updateOne({ name }, { $set: { imageUrl: url } });
    }
  }
  for (const [name, discount] of Object.entries(DISCOUNTS)) {
    await ProductModel.updateOne({ name, compareAtPrice: null, isPromo: { $ne: true } }, { $set: discount });
  }

  for (const [index, capacity] of TABLE_CAPACITIES.entries()) {
    await TableModel.updateOne(
      { number: index + 1 },
      { $setOnInsert: { capacity } },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  for (const { name, ...fields } of REWARDS) {
    await CouponTemplateModel.updateOne(
      { name },
      { $setOnInsert: fields },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  console.log({
    categorias: await CategoryModel.countDocuments(),
    productos: await ProductModel.countDocuments(),
    mesas: await TableModel.countDocuments(),
    recompensas: await CouponTemplateModel.countDocuments(),
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
