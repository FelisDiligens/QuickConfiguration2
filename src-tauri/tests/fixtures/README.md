Files used in unit tests.

| File name                      | Description                                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `test.txt`                     | Text file containing `test` encoded in UTF-8                                                                                  |
| `test.zip`                     | ZIP archive containing `test.txt`                                                                                             |
| `pixel.jpg`                    | 1x1 white pixel image JPEG                                                                                                    |
| `pixel.png`                    | 1x1 white pixel image PNG                                                                                                     |
| `pixel.dds`                    | 1x1 white pixel texture DDS                                                                                                   |
| `pixel_extracted.dds`          | `pixel.dds` packed into BA2 and then extracted from it                                                                        |
| `general_default.ba2`          | BA2 archive containing `test.txt` with format `General` and compression `Default`                                             |
| `general_none.ba2`             | BA2 archive containing `test.txt` with format `General` and compression `None`                                                |
| `general_none_sounds.ba2`      | BA2 archive containing `sound/fx/sine.wav` and `sound/fx/sine.xwm` files with format `General` and compression `None`         |
| `dds_default.ba2`              | BA2 archive containing `pixel.dds` with format `DDS` and compression `Default`                                                |
| `dds_default_textures.ba2`     | BA2 archive containing `pixel.dds` in `Textures` folder (=> `Textures/pixel.dds`) with format `DDS` and compression `Default` |
| `sine.wav`                     | 440Hz sine wave made with Audacity                                                                                            |
| `sine.xwm`                     | WAV file converted using Skyrim Audio Converter                                                                               |
| `Fallout76Prefs.ini`           | Default game ini file                                                                                                         |
| `Fallout76Prefs_formatted.ini` | Default game ini file as saved by rust-ini (only difference is newlines between ini sections)                                 |