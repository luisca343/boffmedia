import { hasResource } from '../../pixelmon-archive';
import { Inject, Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PokemonDataService } from './pokemon-data.service';
import { POKEMON_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { IPokemonRepository } from '../../repositories/interfaces/pokemon.repository.interface';
import { publicPath } from '@/config/paths';
import { ASSET, joinAssetPath } from '@boffmedia/asset-paths';

@Injectable()
export class PokemonImageService {
  constructor(
    private readonly pokemonDataService: PokemonDataService,
    @Inject(POKEMON_REPOSITORY_TOKEN)
    private readonly pokemonRepository: IPokemonRepository,
  ) {}

  private dexCache: { [key: string]: { date: Date; data: any[] } } = {};

  getItemSprite(name: string) {
    const itemFileName1 = name.replaceAll('_', '').toUpperCase();
    const itemFileName2 = name;
    const sprite = publicPath(
      'smartrotom/img/sprites/items',
      itemFileName1 + '.png',
    );
    const sprite2 = publicPath(
      'smartrotom/img/sprites/items/other',
      itemFileName2 + '.png',
    );
    if (fs.existsSync(sprite))
      return {
        url: joinAssetPath(
          `${ASSET.smartrotom.img}/sprites/items`,
          itemFileName1 + '.png',
        ),
      };
    if (fs.existsSync(sprite2))
      return {
        url: joinAssetPath(
          `${ASSET.smartrotom.img}/sprites/items/other`,
          itemFileName2 + '.png',
        ),
      };
    return { url: `${ASSET.smartrotom.img}/sprites/items/000.png` };
  }

  async getImage({
    pokemonId = 1,
    formName = 'base',
    paletteName = 'none',
    uuid,
    type = 'img',
    hide,
  }: {
    pokemonId?: number;
    formName: string;
    paletteName?: string;
    uuid: string;
    type?: string;
    hide?: number;
  }) {
    const pokemon = this.pokemonDataService.getSpeciesByDex(pokemonId);
    if (!pokemon) {
      throw new Error(`Pokemon with id ${pokemonId} not found`);
    }

    const form =
      pokemon.forms.find((f) => f.name === formName) || pokemon.forms[0];
    let status = 0;

    if (pokemonId > 0) {
      if (
        !this.dexCache[uuid] ||
        new Date().getTime() - this.dexCache[uuid].date.getTime() > 1000
      ) {
        const pokemonStatus =
          await this.pokemonRepository.getUserRegistriesForCache(uuid);
        this.dexCache[uuid] = { date: new Date(), data: pokemonStatus };
      }
      const pokemonStatus = this.dexCache[uuid].data;
      const pokemonStatusFiltered =
        hide == 1
          ? pokemonStatus.filter(
              (p) =>
                p.pokemonId == pokemonId &&
                p.formId === formName &&
                p.paletteId === paletteName,
            )
          : pokemonStatus.filter(
              (p) => p.pokemonId == pokemonId && p.formId === formName,
            );

      if (pokemonStatusFiltered.length > 0) {
        status = pokemonStatusFiltered[0].caughtAt
          ? 2
          : pokemonStatusFiltered[0].seenAt
            ? 1
            : 0;
      }
    }

    let showImg = status !== 0;
    showImg = true;

    if (type === 'img') {
      const imageFolder =
        paletteName === 'shiny'
          ? 'Front Shiny'
          : paletteName === 'none'
            ? 'Front'
            : '';
      const pokemonImageName =
        formName == 'base'
          ? pokemon.name.toUpperCase()
          : `${pokemon.name.toUpperCase()}_${form.name!.toUpperCase()}`;

      const image = publicPath(
        'smartrotom/img/sprites',
        imageFolder,
        `${pokemonImageName}.png`,
      );
      if (fs.existsSync(image))
        return {
          url: joinAssetPath(
            `${ASSET.smartrotom.img}/sprites`,
            imageFolder,
            `${pokemonImageName}.png`,
          ),
          type: 'image',
          status,
          showImg,
        };
    }

    const genders =
      form.genderProperties ?? pokemon.forms[0].genderProperties ?? [];
    const palette =
      genders
        .flatMap((gender) => gender.palettes)
        .find((entry) => entry.name === paletteName) ?? genders[0]?.palettes[0];

    const sprite = this.getSpriteURL(palette, pokemonId);

    const url = `assets/pixelmon/textures/${sprite.split(':')[1]}`;
    const publicDir = publicPath('smartrotom/packs/resourcepack', url);

    if (fs.existsSync(publicDir))
      return {
        url: path.posix.join('/smartrotom/packs/resourcepack', url),
        type: 'sprite',
        status,
        showImg,
      };
    if (hasResource(url))
      return {
        url: path.posix.join('/smartrotom/packs/pixelmon', url),
        type: 'sprite',
        status,
        showImg,
      };
    return {
      url: '/smartrotom/packs/pixelmon/assets/pixelmon/textures/pokemon/000_missingno/all/base/none/sprite.png',
      status,
      showImg,
    };
  }

  getSpriteURL(palette: any, pokemonId?: number) {
    const resource = palette?.sprite?.resource || palette?.sprite;
    if (!resource && pokemonId === 774)
      return 'pixelmon:pokemon/774_minior/all/meteor/none/sprite.png';
    if (pokemonId === 1022 || pokemonId === 1023)
      return resource?.replace('/base/neon/', '/base/none/');
    if (pokemonId === 1024) return resource?.replace('/stellar/', '/normal/');
    return resource;
  }

  getSimpleSprite(
    pokemonId: number,
    formName: string = 'base',
    paletteName: string = 'none',
  ): string {
    try {
      const pokemon = this.pokemonDataService.getSpeciesByDex(pokemonId);
      if (!pokemon) {
        return '/smartrotom/packs/pixelmon/assets/pixelmon/textures/pokemon/000_missingno/all/base/none/sprite.png';
      }

      const form =
        pokemon.forms.find((f) => f.name === formName) || pokemon.forms[0];

      // Get palette
      let palette;
      if (form.genderProperties) {
        for (const genderProperty of Object.values(form.genderProperties)) {
          if (genderProperty && genderProperty.palettes) {
            for (const p of genderProperty.palettes) {
              if (p && p.name === paletteName) {
                palette = p;
                break;
              }
            }
            if (palette) break;
          }
        }
      }

      if (
        !palette &&
        form.genderProperties &&
        form.genderProperties[0] &&
        form.genderProperties[0].palettes
      ) {
        palette = form.genderProperties[0].palettes[0];
      }

      if (!palette) {
        return '/smartrotom/packs/pixelmon/assets/pixelmon/textures/pokemon/000_missingno/all/base/none/sprite.png';
      }

      const spriteResource = this.getSpriteURL(palette, pokemonId);
      if (!spriteResource) {
        return '/smartrotom/packs/pixelmon/assets/pixelmon/textures/pokemon/000_missingno/all/base/none/sprite.png';
      }

      const url = `assets/pixelmon/textures/${spriteResource.split(':')[1]}`;
      const publicDir = publicPath('smartrotom/packs/resourcepack', url);

      if (fs.existsSync(publicDir)) {
        return path.posix.join('/smartrotom/packs/resourcepack', url);
      }
      if (hasResource(url)) {
        return path.posix.join('/smartrotom/packs/pixelmon', url);
      }
      return '/smartrotom/packs/pixelmon/assets/pixelmon/textures/pokemon/000_missingno/all/base/none/sprite.png';
    } catch (_error: any) {
      return '/smartrotom/packs/pixelmon/assets/pixelmon/textures/pokemon/000_missingno/all/base/none/sprite.png';
    }
  }
}
