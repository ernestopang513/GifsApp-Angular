import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { environment } from '@environments/environment';
import type { GiphyResponse } from '../interfaces/giphy.interfaces';
import { Gif } from '../interfaces/git.interface';
import { GifMapper } from '../mapper/gif.mapper';
import { map, Observable, tap } from 'rxjs';

const Gif_KEY = 'gifs'

const loadFromLocalStorage = (): Record<string, Gif[]>=> {
    const searchHistory = localStorage.getItem(Gif_KEY);
    return searchHistory ? JSON.parse(searchHistory) : {};
};


// Record<string, Gif[]>

@Injectable({providedIn: 'root'})
export class GifService {
    
    private http = inject(HttpClient);

    trendingGifs = signal<Gif[]>([]);

    trendingGifsLoading = signal(false);

    private trendingPage = signal(0);

    trendingGifGroup = computed<Gif[][]>(() => {
        const groups = [];
        for(let i = 0; i < this.trendingGifs().length; i += 3) {
            groups.push(this.trendingGifs().slice(i, i + 3));
        }
        return groups;
    })


    searchHistory = signal<Record<string,Gif[]>>(loadFromLocalStorage());

    searchHistoryKeys = computed(() => Object.keys(this.searchHistory()));

    constructor() {
        this.loadTrendingGifs();
    }

    loadTrendingGifs() {

        if(this.trendingGifsLoading()) return;


        this.trendingGifsLoading.set(true)
        
        this.http.get<GiphyResponse>(`${environment.giphyUrl}/gifs/trending`, {
            params: {
                api_key: environment.giphyApiKey,
                limit: 20,
                offset: this.trendingPage() * 20,
            }
        }).subscribe( (resp) => {
            const gifs = GifMapper.mapGiphyItemsToGifArray(resp.data);
            this.trendingGifs.update(currentGifs => [
                ...currentGifs,
                ...gifs
            ]);
            this.trendingPage.update(current => current + 1)
            this.trendingGifsLoading.set(false)
        })

    }
    
    searchGif(query: string): Observable<Gif[]>{
        
        return this.http.get<GiphyResponse>(`${environment.giphyUrl}/gifs/search`, {
            params: {
                q: query,
                api_key: environment.giphyApiKey,
                limit: 20,
            }
        })
        .pipe(
            map( ({data}) => GifMapper.mapGiphyItemsToGifArray(data)  ),
            tap(items => {
                this.searchHistory.update(history => ({
                    ...history,
                    [query.toLowerCase()]: items,
                }))
            })
        )
        // .subscribe( (resp) => {
        //     const gifs = GifMapper.mapGiphyItemsToGifArray(resp.data);
        //     this.searchGifs.set(gifs);
        //     this.searchGifsLoading.set(false)
        //     console.log({gifs});
        // })

    }

    getHistoryGifs(query: string): Gif[] {
        return this.searchHistory()[query] ?? [];
    }

    saveToLocalStorage = effect(() => {
        localStorage.setItem(Gif_KEY, JSON.stringify(this.searchHistory()));
    });




}