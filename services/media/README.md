# media

Файлы, аватары, клипы (MinIO/S3), выдача токенов для голоса (LiveKit).

## Создание проекта

Из папки `services/`:

```bash
mix phx.new media --no-html --no-assets --no-mailer --no-ecto
```

Затем перенесите этот README внутрь созданного проекта.

## Библиотеки

req_s3 или ex_aws, image (libvips), joken (токены LiveKit)

## События (NATS)

clip.uploaded

## Контракты

Типы данных, которые сервис отдаёт фронтенду, описаны в `packages/contracts`.
Меняя ответ API, обновите контракт в том же pull request.
