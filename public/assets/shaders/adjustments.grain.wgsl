struct EntryPointParams_std140_0
{
    @align(16) intensity_0 : f32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

fn pcg_0( input_0 : u32) -> u32
{
    var state_0 : u32 = input_0 * u32(747796405) + u32(2891336453);
    var word_0 : u32 = ((((state_0 >> ((((state_0 >> (u32(28)))) + u32(4))))) ^ (state_0))) * u32(277803737);
    return (((word_0 >> (u32(22)))) ^ (word_0));
}

fn random2_0( gid_1 : vec2<u32>,  seed_0 : u32) -> vec2<f32>
{
    var hash_0 : u32 = pcg_0(pcg_0(pcg_0(gid_1.x) + gid_1.y) + seed_0);
    return vec2<f32>(f32((hash_0 & (u32(255)))), f32((((hash_0 >> (u32(8)))) & (u32(255))))) / vec2<f32>(255.0f);
}

fn max_channel_0( color_0 : vec3<f32>) -> f32
{
    return max(color_0.x, max(color_0.y, color_0.z));
}

fn min_channel_0( color_1 : vec3<f32>) -> f32
{
    return min(color_1.x, min(color_1.y, color_1.z));
}

fn max_chroma_0( lightness_0 : f32,  lowest_0 : f32,  ceiling_0 : f32) -> f32
{
    return max(ceiling_0 - lowest_0 - abs(2.0f * lightness_0 - ceiling_0 - lowest_0), 0.0f);
}

fn clamp_to_original_range_0( adjusted_0 : vec3<f32>,  original_1 : vec3<f32>) -> vec3<f32>
{
    return clamp(adjusted_0, vec3<f32>(min(0.0f, min_channel_0(original_1))), vec3<f32>(max(1.0f, max_channel_0(original_1))));
}

@compute
@workgroup_size(16, 16, 1)
fn grain(@builtin(global_invocation_id) gid_2 : vec3<u32>)
{
    var gid_3 : vec2<u32> = gid_2.xy;
    if(is_outside_texture_0(gid_3, entryPointParams_original_0))
    {
        return;
    }
    var _S2 : vec3<i32> = vec3<i32>(vec3<u32>(gid_3, u32(0)));
    var _S3 : vec4<f32> = (textureLoad((entryPointParams_original_0), ((_S2)).xy, ((_S2)).z));
    var _S4 : vec3<f32> = _S3.xyz;
    var brightness_0 : f32 = saturate(dot(_S4, vec3<f32>(0.3333333432674408f)));
    var random_pair_0 : vec2<f32> = random2_0(gid_3, u32(0));
    var random_normal_0 : f32 = sqrt(-2.0f * log(max(0.00100000004749745f, random_pair_0.x))) * cos(6.28318023681640625f * random_pair_0.y) * 0.15000000596046448f;
    var _S5 : f32 = 1.0f - brightness_0;
    var max_chan_0 : f32 = max_channel_0(_S4);
    var min_chan_0 : f32 = min_channel_0(_S4);
    var lightness_1 : f32 = (max_chan_0 + min_chan_0) / 2.0f;
    var grain_lightness_0 : f32 = lightness_1 + random_normal_0 * (10.0f * pow(brightness_0, 4.0f) * _S5) * entryPointParams_0.intensity_0;
    var _S6 : f32 = min(0.0f, min_chan_0);
    var _S7 : f32 = max(1.0f, max_chan_0);
    var max_chroma_before_0 : f32 = max_chroma_0(lightness_1, _S6, _S7);
    var chroma_scale_0 : f32;
    if(max_chroma_before_0 > 0.0f)
    {
        chroma_scale_0 = max_chroma_0(grain_lightness_0, _S6, _S7) / max_chroma_before_0;
    }
    else
    {
        chroma_scale_0 = 1.0f;
    }
    textureStore((entryPointParams_output_0), (gid_3), (vec4<f32>(clamp_to_original_range_0(vec3<f32>(grain_lightness_0) + (_S4 - vec3<f32>(lightness_1)) * vec3<f32>(chroma_scale_0) + vec3<f32>((random_normal_0 * _S5 * entryPointParams_0.intensity_0)), _S4), _S3.w)));
    return;
}

