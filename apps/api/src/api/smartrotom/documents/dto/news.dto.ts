import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsInt,
  IsOptional,
  Min,
  IsEmail,
  MaxLength,
  IsBoolean,
  IsIn,
  IsISO8601,
  Max,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { NEWS_SECTIONS, NewsSection } from '@/_db/schema/SmartRotomDocuments';

// Trimmed; blank means "no value" so staff clearing the field stores null.
const blankToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateNewsDto extends BaseDto {
  @ApiProperty({
    description:
      'News ID. Ignored on create — the database assigns it, and the update ' +
      'route takes it from the URL. Optional so a client never has to invent one.',
    example: 1,
    required: false,
  })
  @IsOptional()
  @IsInt()
  id?: number;

  @ApiProperty({
    description: 'News title',
    example: 'Exciting New Features Released!',
  })
  @IsNotEmpty()
  @IsString()
  title: string;

  @ApiProperty({
    description: 'News subtitle',
    example: "Discover what's new in this update",
    required: false,
  })
  @IsOptional()
  @IsString()
  subtitle?: string;

  @ApiProperty({
    description: 'News section (one of the five Furret Today sections)',
    enum: NEWS_SECTIONS,
    example: 'servidor',
    required: false,
  })
  @IsOptional()
  @IsIn(NEWS_SECTIONS)
  category?: NewsSection;

  @ApiProperty({
    description: 'News subcategory',
    example: 'Game Features',
    required: false,
  })
  @IsOptional()
  @IsString()
  subcategory?: string;

  @ApiProperty({
    description: 'Whether the article is published',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @ApiProperty({
    description: 'Whether the article is featured',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @ApiProperty({
    description: 'News content',
    example: 'We are excited to announce the release of new features...',
  })
  @IsString()
  content: string;

  @ApiProperty({
    description: 'Button text for call-to-action',
    example: 'Learn More',
    required: false,
  })
  @IsOptional()
  @IsString()
  buttonText?: string;

  @ApiProperty({
    description: 'Image URL for the news',
    example: 'https://example.com/news-image.jpg',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  imageUrl?: string;

  @ApiProperty({
    description: 'Byline author name',
    example: 'Ada Furret',
    required: false,
  })
  @IsOptional()
  @IsString()
  author?: string;

  @ApiProperty({
    description: 'Author masthead role',
    example: 'Editora de comunidad',
    required: false,
  })
  @IsOptional()
  @IsString()
  authorRole?: string;

  @ApiProperty({
    description: 'Magazine issue number',
    example: 12,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  issue?: number;

  @ApiProperty({
    description: 'Big figure printed on the cover art (null clears)',
    example: '42',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  coverFigure?: string | null;

  @ApiProperty({
    description: 'What the cover figure counts (null clears)',
    example: 'jugadores',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  coverLabel?: string | null;

  @ApiProperty({
    description:
      'How many words of the title get the big treatment on the cover (null = automatic)',
    example: 3,
    required: false,
    nullable: true,
    type: Number,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  bigWords?: number | null;

  @ApiProperty({
    description: 'Exclusive article (shown with the exclusive sticker)',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  exclusive?: boolean;

  @ApiProperty({
    description: '«Furret apunta» aside, max 280 (blank or null clears)',
    example: 'Entra con tu equipo ya montado.',
    required: false,
    nullable: true,
    type: String,
  })
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(280)
  aside?: string | null;

  @ApiProperty({
    description: 'Event day and hour as an ISO 8601 date (null clears)',
    example: '2026-12-20T18:00:00.000Z',
    required: false,
    nullable: true,
    type: String,
  })
  @Transform(blankToNull)
  @IsOptional()
  @IsISO8601({ strict: true })
  eventAt?: string | null;

  @ApiProperty({
    description: 'Event facts line, max 120 (blank or null clears)',
    example: 'Inscripción gratis · 32 plazas',
    required: false,
    nullable: true,
    type: String,
  })
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  eventFacts?: string | null;
}

export class UpdateNewsDto extends CreateNewsDto {}

export class NewsStatusDto extends BaseDto {
  @ApiProperty({
    description: 'Array of news IDs to publish',
    example: [1, 2, 3],
    type: [Number],
  })
  @IsNotEmpty()
  @IsInt({ each: true })
  @Min(1, { each: true })
  published: number[];

  @ApiProperty({
    description: 'News ID to feature',
    example: 1,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  featured: number;
}

export class GetNewsDto extends BaseDto {
  @ApiProperty({
    description: 'Filter by published status',
    example: 'true',
    required: false,
  })
  @IsOptional()
  @IsString()
  published?: string;
}

export class CreateNewsCommentDto extends BaseDto {
  @ApiProperty({
    description: 'Comment author UUID',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;

  @ApiProperty({
    description: 'Comment body',
    example: 'Great update!',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  body: string;
}

export class NewsletterSubscribeDto extends BaseDto {
  @ApiProperty({
    description: 'Subscriber email address',
    example: 'reader@example.com',
  })
  @IsNotEmpty()
  @IsEmail()
  email: string;
}
