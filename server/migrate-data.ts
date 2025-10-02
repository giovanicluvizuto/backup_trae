#!/usr/bin/env tsx
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import { characters, appSettings } from '@shared/schema-sqlite';
import fs from 'fs/promises';
import path from 'path';

// Migration script to move data from JSON to PostgreSQL
async function migrateData() {
  try {
    console.log('🚀 Starting data migration from JSON to PostgreSQL...');
    
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL not found');
    }
    
    const sql = neon(process.env.DATABASE_URL);
    const db = drizzle(sql);
    
    // Read current JSON data  
    const jsonPath = path.join(process.cwd(), 'server', 'data', 'app-config.json');
    const jsonData = await fs.readFile(jsonPath, 'utf-8');
    const data = JSON.parse(jsonData);
    
    console.log('📄 Loaded JSON data with', data.characters?.length || 0, 'characters');
    
    // Clear existing data
    await db.delete(characters);
    await db.delete(appSettings);
    console.log('🗑️ Cleared existing PostgreSQL data');
    
    // Insert characters
    if (data.characters && data.characters.length > 0) {
      for (const char of data.characters) {
        await db.insert(characters).values({
          id: char.id,
          characterName: char.characterName,
          shortDescription: char.shortDescription,
          prompt: char.prompt,
          voiceId: char.voiceId,
          language: char.language || 'pt-BR',
          videoUrl: char.videoUrl,
          isActive: char.isActive || false,
        });
      }
      console.log('✅ Migrated', data.characters.length, 'characters');
    }
    
    // Insert settings
    await db.insert(appSettings).values({
      currentCharacterId: data.currentCharacterId,
      footerText: data.footerText || 'Jesus IA 2025',
      voicesByLanguage: JSON.stringify(data.voicesByLanguage || {}),
      translations: JSON.stringify(data.ui || {}),
    });
    console.log('✅ Migrated app settings');
    
    console.log('🎉 Migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrateData();